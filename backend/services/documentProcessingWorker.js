import fs from 'node:fs/promises';

import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { readObjectInfoAndStream } from './storageService.js';

const POLL_INTERVAL_MS = 5000;
const MAX_PDF_SIZE = 50 * 1024 * 1024;
const MAX_ATTEMPTS = 3;
const STALE_JOB_MS = 2 * 60 * 1000;
const RETRY_DELAY_MS = 15000;

let workerStarted = false;
let stopping = false;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function recoverInterruptedJobs() {
  const staleBefore = new Date(Date.now() - STALE_JOB_MS);

  await prisma.documentProcessingJob.updateMany({
    where: {
      status: 'PROCESSING',
      startedAt: { lt: staleBefore },
      attemptCount: { lt: MAX_ATTEMPTS },
    },
    data: {
      status: 'QUEUED',
      startedAt: null,
      nextRetryAt: new Date(),
      errorMessage: 'Recovered after interrupted processing.',
    },
  });

  await prisma.documentProcessingJob.updateMany({
    where: {
      status: 'PROCESSING',
      startedAt: { lt: staleBefore },
      attemptCount: { gte: MAX_ATTEMPTS },
    },
    data: {
      status: 'FAILED',
      startedAt: null,
      nextRetryAt: null,
      completedAt: new Date(),
      errorMessage: 'Maximum processing attempts reached.',
    },
  });
}

async function claimNextJob() {
  const now = new Date();

  const candidate = await prisma.documentProcessingJob.findFirst({
    where: {
      status: 'QUEUED',
      attemptCount: { lt: MAX_ATTEMPTS },
      OR: [
        { nextRetryAt: null },
        { nextRetryAt: { lte: now } },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  if (!candidate) return null;

  const claim = await prisma.documentProcessingJob.updateMany({
    where: {
      id: candidate.id,
      status: 'QUEUED',
      attemptCount: { lt: MAX_ATTEMPTS },
      OR: [
        { nextRetryAt: null },
        { nextRetryAt: { lte: now } },
      ],
    },
    data: {
      status: 'PROCESSING',
      startedAt: now,
      attemptCount: { increment: 1 },
      nextRetryAt: null,
      errorMessage: null,
    },
  });

  if (claim.count !== 1) return null;

  return prisma.documentProcessingJob.findUnique({
    where: { id: candidate.id },
    include: {
      resource: true,
      version: true,
    },
  });
}

// DOWNLOAD PDF FROM SUPABASE, S3 OR LOCAL STORAGE

async function getPdfBuffer(resource, version) {
  const storageKey = version?.storageKey || resource.storageKey;

  const object = await readObjectInfoAndStream({
    storageKey,
    mimeType: resource.mimeType,
    filename: resource.originalFilename,
  });

  let buffer;

  if (
    object.provider === 's3' ||
    object.provider === 'supabase'
  ) {
    if (!object.signedUrl) {
      throw new Error(
        `${object.provider} did not return a signed download URL.`
      );
    }

    const response = await fetch(object.signedUrl, {
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      throw new Error(
        `Storage download failed: HTTP ${response.status}`
      );
    }

    const contentLength = Number(
      response.headers.get('content-length') || 0
    );

    if (contentLength > MAX_PDF_SIZE) {
      throw new Error(
        'PDF exceeds the 50 MB processing limit.'
      );
    }

    buffer = Buffer.from(await response.arrayBuffer());
  } else if (object.provider === 'local') {
    if (!object.filePath) {
      throw new Error(
        'Local storage did not return a valid file path.'
      );
    }

    buffer = await fs.readFile(object.filePath);
  } else {
    throw new Error(
      `Unsupported storage provider: ${object.provider}`
    );
  }

  if (!buffer.length) {
    throw new Error('PDF file is empty.');
  }

  if (buffer.length > MAX_PDF_SIZE) {
    throw new Error(
      'PDF exceeds the 50 MB processing limit.'
    );
  }

  return buffer;
}

async function sendForIndexing(job, buffer) {
  if (!env.aiServiceSecret) {
    throw new Error(
      'AI service shared secret is not configured.'
    );
  }

  const baseUrl = env.aiServiceUrl.replace(/\/+$/, '');

  const response = await fetch(`${baseUrl}/index`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-AI-Service-Secret': env.aiServiceSecret,
    },
    body: JSON.stringify({
      resource_id: job.resourceId,
      version: job.version?.versionNumber || 1,
      file_base64: buffer.toString('base64'),
    }),
    signal: AbortSignal.timeout(180000),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.detail ||
      result.message ||
      `AI indexing failed: HTTP ${response.status}`
    );
  }

  if (
    !result.success ||
    !Number.isInteger(result.chunk_count) ||
    result.chunk_count < 1
  ) {
    throw new Error(
      'AI service returned an invalid indexing result.'
    );
  }

  return result;
}

async function processJob(job) {
  try {
    if (!job?.resource) {
      throw new Error(
        'Resource associated with processing job was not found.'
      );
    }

    if (job.resource.fileType !== 'PDF') {
      throw new Error(
        'Only PDF documents can be indexed.'
      );
    }

    const buffer = await getPdfBuffer(
      job.resource,
      job.version
    );

    const result = await sendForIndexing(job, buffer);

    await prisma.documentProcessingJob.update({
      where: { id: job.id },
      data: {
        status: 'COMPLETED',
        chunkCount: result.chunk_count,
        errorMessage: null,
        startedAt: null,
        nextRetryAt: null,
        completedAt: new Date(),
      },
    });

    console.info(
      `[Phronesis Worker] Indexed resource ${job.resourceId}, version ${job.version?.versionNumber || 1}, chunks ${result.chunk_count}`
    );
  } catch (error) {
    const message = String(
      error?.message || error
    ).slice(0, 5000);

    const retry = job.attemptCount < MAX_ATTEMPTS;

    await prisma.documentProcessingJob.update({
      where: { id: job.id },
      data: {
        status: retry ? 'QUEUED' : 'FAILED',
        errorMessage: message,
        startedAt: null,
        nextRetryAt: retry
          ? new Date(Date.now() + RETRY_DELAY_MS)
          : null,
        completedAt: retry ? null : new Date(),
      },
    });

    console.error(
      `[Phronesis Worker] Job ${job.id} failed (attempt ${job.attemptCount}/${MAX_ATTEMPTS}):`,
      message
    );
  }
}

export function startDocumentProcessingWorker() {
  if (workerStarted) return;

  workerStarted = true;
  stopping = false;

  (async () => {
    console.info('[Phronesis Worker] Started.');

    try {
      await recoverInterruptedJobs();
    } catch (error) {
      console.error(
        '[Phronesis Worker] Recovery failed:',
        error
      );
    }

    while (!stopping) {
      try {
        const job = await claimNextJob();

        if (job) {
          await processJob(job);
        } else {
          await sleep(POLL_INTERVAL_MS);
        }
      } catch (error) {
        console.error(
          '[Phronesis Worker] Polling error:',
          error
        );

        await sleep(POLL_INTERVAL_MS);
      }
    }

    workerStarted = false;

    console.info('[Phronesis Worker] Stopped.');
  })();
}

export function stopDocumentProcessingWorker() {
  stopping = true;
}
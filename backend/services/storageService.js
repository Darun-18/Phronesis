import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';

import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { computeBufferSha256 } from '../utils/crypto.js';

export const ALLOWED_MIME_MAP = {
  pdf: ['application/pdf'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  doc: ['application/msword'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  txt: ['text/plain'],
};

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export const sanitizeFilename = (filename) => {
  const base = path
    .basename(String(filename || 'document'))
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '');

  return base.slice(0, 180) || 'document';
};

export const validateFileMetadata = ({
  filename,
  mimeType,
  fileSize,
}) => {
  if (!filename || typeof filename !== 'string') {
    throw new AppError(
      'A valid filename is required',
      400,
      'INVALID_FILENAME'
    );
  }

  const ext = path.extname(filename).slice(1).toLowerCase();

  if (!ext || !ALLOWED_MIME_MAP[ext]) {
    throw new AppError(
      `Unsupported file extension .${ext}. Allowed: ${Object.keys(
        ALLOWED_MIME_MAP
      ).join(', ')}`,
      400,
      'INVALID_FILE_TYPE'
    );
  }

  const allowedMimes = ALLOWED_MIME_MAP[ext];

  if (
    mimeType &&
    !allowedMimes.includes(mimeType) &&
    mimeType !== 'application/octet-stream'
  ) {
    throw new AppError(
      `MIME type ${mimeType} does not match extension .${ext}`,
      400,
      'MIME_MISMATCH'
    );
  }

  const parsedSize = Number(fileSize);

  if (
    !Number.isSafeInteger(parsedSize) ||
    parsedSize <= 0 ||
    parsedSize > MAX_FILE_SIZE_BYTES
  ) {
    throw new AppError(
      `File size must be between 1 byte and ${
        MAX_FILE_SIZE_BYTES / (1024 * 1024)
      } MB`,
      400,
      'INVALID_FILE_SIZE'
    );
  }

  return {
    ext: ext.toUpperCase(),
    safeFilename: sanitizeFilename(filename),
  };
};

export const generateStorageKey = (userId, safeFilename) => {
  if (!userId) {
    throw new AppError(
      'Invalid storage owner',
      400,
      'INVALID_STORAGE_OWNER'
    );
  }

  return `resources/${userId}/${crypto.randomUUID()}-${sanitizeFilename(
    safeFilename
  )}`;
};

// Development malware scanning hook.
// Replace with a real antivirus scanner before production.
export const scanFileHook = async ({ buffer, filename }) => {
  const eicar =
    'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

  if (!Buffer.isBuffer(buffer)) {
    throw new AppError(
      'Invalid file buffer',
      400,
      'INVALID_FILE_BUFFER'
    );
  }

  if (buffer.includes(eicar)) {
    throw new AppError(
      `Malware signature detected in ${filename}`,
      400,
      'MALWARE_DETECTED'
    );
  }

  return {
    clean: true,
    engine: 'hook-dev',
  };
};

// --------------------------------------------------
// PROVIDER CONFIGURATION
// --------------------------------------------------

let s3Client = null;
let supabaseClient = null;

const getStorageProvider = () =>
  String(env.storageProvider || 'local').toLowerCase();

const isS3Configured = () =>
  getStorageProvider() === 's3' &&
  Boolean(
    env.s3Bucket &&
    env.s3AccessKeyId &&
    env.s3SecretAccessKey
  );

const isSupabaseConfigured = () =>
  getStorageProvider() === 'supabase' &&
  Boolean(
    process.env.SUPABASE_URL?.trim() &&
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );

const getS3Client = () => {
  if (!isS3Configured()) {
    throw new AppError(
      'S3 storage is not configured correctly',
      500,
      'S3_NOT_CONFIGURED'
    );
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region: env.s3Region,
      ...(env.s3Endpoint ? { endpoint: env.s3Endpoint } : {}),
      forcePathStyle: Boolean(env.s3Endpoint),
      credentials: {
        accessKeyId: env.s3AccessKeyId,
        secretAccessKey: env.s3SecretAccessKey,
      },
    });
  }

  return s3Client;
};

const getSupabaseClient = () => {
  if (!isSupabaseConfigured()) {
    throw new AppError(
      'Supabase Storage is not configured correctly',
      500,
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  if (!supabaseClient) {
    supabaseClient = createClient(
      process.env.SUPABASE_URL.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY.trim(),
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }

  return supabaseClient;
};

const getSupabaseBucket = () =>
  process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'phronesis-files';

// --------------------------------------------------
// LOCAL PATH VALIDATION
// --------------------------------------------------

const resolveLocalPath = (storageKey) => {
  if (
    typeof storageKey !== 'string' ||
    !storageKey.trim() ||
    path.isAbsolute(storageKey)
  ) {
    throw new AppError(
      'Invalid storage key path',
      400,
      'INVALID_STORAGE_KEY'
    );
  }

  const normalizedKey = storageKey.replace(/\\/g, '/');

  if (
    normalizedKey.split('/').some(
      (part) => part === '..' || part === '.'
    )
  ) {
    throw new AppError(
      'Invalid storage key path',
      400,
      'INVALID_STORAGE_KEY'
    );
  }

  const storageRoot = path.resolve(env.localStorageDir);
  const fullPath = path.resolve(storageRoot, normalizedKey);
  const relativePath = path.relative(storageRoot, fullPath);

  if (
    !relativePath ||
    relativePath.startsWith('..') ||
    path.isAbsolute(relativePath)
  ) {
    throw new AppError(
      'Invalid storage key path',
      400,
      'INVALID_STORAGE_KEY'
    );
  }

  return fullPath;
};

// --------------------------------------------------
// SIGNED UPLOAD TARGET
// --------------------------------------------------

export const getSignedUploadTarget = async ({
  resourceId,
  storageKey,
  mimeType,
}) => {
  if (isSupabaseConfigured()) {
    return {
      provider: 'local',
      method: 'PUT',
      uploadUrl: `/api/resources/local-upload/${resourceId}`,
    };
  }

  if (isS3Configured()) {
    const command = new PutObjectCommand({
      Bucket: env.s3Bucket,
      Key: storageKey,
      ContentType: mimeType,
    });

    const uploadUrl = await getSignedUrl(
      getS3Client(),
      command,
      { expiresIn: 900 }
    );

    return {
      provider: 's3',
      method: 'PUT',
      uploadUrl,
    };
  }

  if (getStorageProvider() !== 'local') {
    throw new AppError(
      'Selected storage provider is not configured',
      500,
      'STORAGE_PROVIDER_NOT_CONFIGURED'
    );
  }

  return {
    provider: 'local',
    method: 'PUT',
    uploadUrl: `/api/resources/local-upload/${resourceId}`,
  };
};

// --------------------------------------------------
// SAVE FILE BUFFER
// --------------------------------------------------

export const saveLocalObject = async ({
  storageKey,
  buffer,
  filename,
  mimeType = 'application/octet-stream',
}) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(
      'Invalid or empty file buffer',
      400,
      'INVALID_FILE_BUFFER'
    );
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      'File size exceeds the 50 MB limit',
      400,
      'FILE_TOO_LARGE'
    );
  }

  await scanFileHook({ buffer, filename });

  const sha256Hash = computeBufferSha256(buffer);

  // Supabase Storage
  if (isSupabaseConfigured()) {
    const { error } = await getSupabaseClient()
      .storage
      .from(getSupabaseBucket())
      .upload(storageKey, buffer, {
        contentType: mimeType,
        upsert: true,
      });

    if (error) {
      throw new AppError(
        `Supabase file upload failed: ${error.message}`,
        502,
        'SUPABASE_UPLOAD_FAILED'
      );
    }

    return {
      sha256Hash,
      fileSize: buffer.length,
    };
  }

  // S3 Storage
  if (isS3Configured()) {
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: env.s3Bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );

    return {
      sha256Hash,
      fileSize: buffer.length,
    };
  }

  // Local filesystem
  if (getStorageProvider() !== 'local') {
    throw new AppError(
      'Selected storage provider is not configured',
      500,
      'STORAGE_PROVIDER_NOT_CONFIGURED'
    );
  }

  const targetPath = resolveLocalPath(storageKey);

  await fs.mkdir(path.dirname(targetPath), {
    recursive: true,
  });

  await fs.writeFile(targetPath, buffer, { flag: 'w' });

  return {
    sha256Hash,
    fileSize: buffer.length,
  };
};

// --------------------------------------------------
// READ FILE / SIGNED DOWNLOAD URL
// --------------------------------------------------

export const readObjectInfoAndStream = async ({
  storageKey,
  mimeType,
  filename,
}) => {
  // Supabase Storage
  if (isSupabaseConfigured()) {
    const { data, error } = await getSupabaseClient()
      .storage
      .from(getSupabaseBucket())
      .createSignedUrl(storageKey, 300, {
        download: sanitizeFilename(filename),
      });

    if (error) {
      if (
        error.message?.toLowerCase().includes('not found') ||
        error.message?.toLowerCase().includes('object')
      ) {
        throw new AppError(
          'Stored file object not found in Supabase',
          404,
          'FILE_OBJECT_MISSING'
        );
      }

      throw new AppError(
        `Supabase file access failed: ${error.message}`,
        502,
        'SUPABASE_READ_FAILED'
      );
    }

    return {
      provider: 'supabase',
      signedUrl: data.signedUrl,
    };
  }

  // S3 Storage
  if (isS3Configured()) {
    const command = new GetObjectCommand({
      Bucket: env.s3Bucket,
      Key: storageKey,
      ResponseContentDisposition: `inline; filename="${sanitizeFilename(
        filename
      )}"`,
      ResponseContentType: mimeType,
    });

    const signedUrl = await getSignedUrl(
      getS3Client(),
      command,
      { expiresIn: 300 }
    );

    return {
      provider: 's3',
      signedUrl,
    };
  }

  // Local filesystem
  if (getStorageProvider() !== 'local') {
    throw new AppError(
      'Selected storage provider is not configured',
      500,
      'STORAGE_PROVIDER_NOT_CONFIGURED'
    );
  }

  const targetPath = resolveLocalPath(storageKey);

  try {
    const stat = await fs.stat(targetPath);

    if (!stat.isFile()) {
      throw new Error('Not a file');
    }

    return {
      provider: 'local',
      filePath: targetPath,
      size: stat.size,
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new AppError(
        'Stored file object not found',
        404,
        'FILE_OBJECT_MISSING'
      );
    }

    throw error;
  }
};

// --------------------------------------------------
// FILE HASH
// --------------------------------------------------

export const computeLocalFileHash = async (storageKey) => {
  // Supabase Storage
  if (isSupabaseConfigured()) {
    const { data, error } = await getSupabaseClient()
      .storage
      .from(getSupabaseBucket())
      .download(storageKey);

    if (error) {
      throw new AppError(
        `Supabase file download failed: ${error.message}`,
        502,
        'SUPABASE_DOWNLOAD_FAILED'
      );
    }

    const buffer = Buffer.from(await data.arrayBuffer());

    return {
      sha256Hash: computeBufferSha256(buffer),
      fileSize: buffer.length,
    };
  }

  // S3
  if (isS3Configured()) {
    const response = await getS3Client().send(
      new GetObjectCommand({
        Bucket: env.s3Bucket,
        Key: storageKey,
      })
    );

    const chunks = [];

    for await (const chunk of response.Body) {
      chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);

    return {
      sha256Hash: computeBufferSha256(buffer),
      fileSize: buffer.length,
    };
  }

  // Local filesystem
  if (getStorageProvider() !== 'local') {
    throw new AppError(
      'Selected storage provider is not configured',
      500,
      'STORAGE_PROVIDER_NOT_CONFIGURED'
    );
  }

  const targetPath = resolveLocalPath(storageKey);

  try {
    const buffer = await fs.readFile(targetPath);

    return {
      sha256Hash: computeBufferSha256(buffer),
      fileSize: buffer.length,
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new AppError(
        'Stored file object not found',
        404,
        'FILE_OBJECT_MISSING'
      );
    }

    throw error;
  }
};

// --------------------------------------------------
// DELETE FILE
// --------------------------------------------------

export const deleteObject = async (storageKey) => {
  // Supabase Storage
  if (isSupabaseConfigured()) {
    const { error } = await getSupabaseClient()
      .storage
      .from(getSupabaseBucket())
      .remove([storageKey]);

    if (error) {
      throw new AppError(
        `Supabase file deletion failed: ${error.message}`,
        502,
        'SUPABASE_DELETE_FAILED'
      );
    }

    return;
  }

  // S3 Storage
  if (isS3Configured()) {
    await getS3Client().send(
      new DeleteObjectCommand({
        Bucket: env.s3Bucket,
        Key: storageKey,
      })
    );

    return;
  }

  // Local filesystem
  if (getStorageProvider() !== 'local') {
    throw new AppError(
      'Selected storage provider is not configured',
      500,
      'STORAGE_PROVIDER_NOT_CONFIGURED'
    );
  }

  const targetPath = resolveLocalPath(storageKey);

  await fs.unlink(targetPath).catch((error) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  });
};
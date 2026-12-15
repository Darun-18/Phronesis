import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { computeBufferSha256 } from '../utils/crypto.js';

export const ALLOWED_MIME_MAP = {
  pdf: ['application/pdf'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  txt: ['text/plain'],
};

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const sanitizeFilename = (filename) => {
  const base = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 180) || 'document';
};

export const validateFileMetadata = ({ filename, mimeType, fileSize }) => {
  const ext = path.extname(filename).replace('.', '').toLowerCase();
  if (!ext || !ALLOWED_MIME_MAP[ext]) {
    throw new AppError(
      `Unsupported file extension .${ext}. Allowed: ${Object.keys(ALLOWED_MIME_MAP).join(', ')}`,
      400,
      'INVALID_FILE_TYPE'
    );
  }
  const allowedMimes = ALLOWED_MIME_MAP[ext];
  if (mimeType && !allowedMimes.includes(mimeType) && mimeType !== 'application/octet-stream') {
    throw new AppError(
      `MIME type ${mimeType} does not match extension .${ext}`,
      400,
      'MIME_MISMATCH'
    );
  }
  if (!fileSize || fileSize <= 0 || fileSize > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      `File size must be between 1 byte and ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB`,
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
  const unique = crypto.randomUUID();
  return `resources/${userId}/${unique}-${safeFilename}`;
};

// Malware scanning integration hook (ClamAV / cloud AV can plug in here)
export const scanFileHook = async ({ buffer, filename }) => {
  // Basic EICAR signature check for development safety
  const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
  if (buffer.includes(eicar)) {
    throw new AppError(`Malware signature detected in ${filename}`, 400, 'MALWARE_DETECTED');
  }
  return { clean: true, engine: 'hook-dev' };
};

let s3Client = null;
const getS3Client = () => {
  if (s3Client) return s3Client;
  s3Client = new S3Client({
    region: env.s3Region,
    ...(env.s3Endpoint ? { endpoint: env.s3Endpoint } : {}),
    credentials: {
      accessKeyId: env.s3AccessKeyId,
      secretAccessKey: env.s3SecretAccessKey,
    },
  });
  return s3Client;
};

const resolveLocalPath = (storageKey) => {
  const full = path.resolve(env.localStorageDir, storageKey);
  if (!full.startsWith(env.localStorageDir)) {
    throw new AppError('Invalid storage key path', 400, 'INVALID_STORAGE_KEY');
  }
  return full;
};

export const getSignedUploadTarget = async ({ resourceId, storageKey, mimeType }) => {
  if (env.storageProvider === 's3' && env.s3Bucket && env.s3AccessKeyId) {
    const command = new PutObjectCommand({
      Bucket: env.s3Bucket,
      Key: storageKey,
      ContentType: mimeType,
    });
    const uploadUrl = await getSignedUrl(getS3Client(), command, { expiresIn: 900 });
    return { provider: 's3', method: 'PUT', uploadUrl };
  }

  return {
    provider: 'local',
    method: 'PUT',
    uploadUrl: `/api/resources/local-upload/${resourceId}`,
  };
};

export const saveLocalObject = async ({ storageKey, buffer, filename }) => {
  await scanFileHook({ buffer, filename });
  const targetPath = resolveLocalPath(storageKey);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, buffer);
  return {
    sha256Hash: computeBufferSha256(buffer),
    fileSize: buffer.length,
  };
};

export const readObjectInfoAndStream = async ({ storageKey, mimeType, filename }) => {
  if (env.storageProvider === 's3' && env.s3Bucket && env.s3AccessKeyId) {
    const command = new GetObjectCommand({
      Bucket: env.s3Bucket,
      Key: storageKey,
      ResponseContentDisposition: `inline; filename="${sanitizeFilename(filename)}"`,
      ResponseContentType: mimeType,
    });
    const signedUrl = await getSignedUrl(getS3Client(), command, { expiresIn: 300 });
    return { provider: 's3', signedUrl };
  }

  const targetPath = resolveLocalPath(storageKey);
  try {
    const stat = await fs.stat(targetPath);
    return { provider: 'local', filePath: targetPath, size: stat.size };
  } catch {
    throw new AppError('Stored file object not found', 404, 'FILE_OBJECT_MISSING');
  }
};

export const computeLocalFileHash = async (storageKey) => {
  if (env.storageProvider === 's3' && env.s3Bucket && env.s3AccessKeyId) {
    return null;
  }
  const targetPath = resolveLocalPath(storageKey);
  const buffer = await fs.readFile(targetPath);
  return {
    sha256Hash: computeBufferSha256(buffer),
    fileSize: buffer.length,
  };
};

export const deleteObject = async (storageKey) => {
  if (env.storageProvider === 's3' && env.s3Bucket && env.s3AccessKeyId) {
    await getS3Client().send(new DeleteObjectCommand({ Bucket: env.s3Bucket, Key: storageKey }));
    return;
  }
  const targetPath = resolveLocalPath(storageKey);
  await fs.unlink(targetPath).catch(() => {});
};

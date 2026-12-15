import crypto from 'node:crypto';

export const generateRandomToken = (bytes = 32) =>
  crypto.randomBytes(bytes).toString('hex');

export const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

export const computeBufferSha256 = (buffer) =>
  crypto.createHash('sha256').update(buffer).digest('hex');

export const verifyHmacSha256 = (payload, signature, secret) => {
  if (!payload || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const sigBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
};

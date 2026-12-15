import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import app from '../app.js';
import { canUserAccessResource } from '../services/accessService.js';
import {
  sanitizeFilename,
  validateFileMetadata,
  scanFileHook,
} from '../services/storageService.js';
import { verifyHmacSha256 } from '../utils/crypto.js';
import { registerSchema } from '../validators/authValidators.js';

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('Security, Validation, Access Control & Payments', () => {
  it('Protected routes reject unauthenticated requests with 401', async () => {
    const endpoints = [
      { method: 'GET', path: '/api/auth/me' },
      { method: 'GET', path: '/api/users/dashboard' },
      { method: 'GET', path: '/api/folders' },
      { method: 'GET', path: '/api/resources/mine' },
      { method: 'POST', path: '/api/ai/ask' },
      { method: 'GET', path: '/api/admin/stats' },
      { method: 'GET', path: '/api/moderation/reports' },
    ];
    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(res.status, 401, `Expected 401 for ${ep.method} ${ep.path}`);
    }
  });

  it('Registration schema rejects mismatched passwords and strips disallowed fields', () => {
    const bad = registerSchema.safeParse({
      name: 'Student A',
      email: 'studenta@example.com',
      password: 'Password123',
      confirmPassword: 'Mismatch123',
    });
    assert.equal(bad.success, false);

    const good = registerSchema.safeParse({
      name: 'Student A',
      email: 'studenta@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'SUPER_ADMIN',
    });
    assert.equal(good.success, true);
    assert.equal(good.data.role, undefined);
  });

  it('File validator blocks invalid extensions, MIME mismatches, and oversized files', () => {
    assert.throws(
      () =>
        validateFileMetadata({
          filename: 'malware.exe',
          mimeType: 'application/x-msdownload',
          fileSize: 1024,
        }),
      { code: 'INVALID_FILE_TYPE' }
    );

    assert.throws(
      () =>
        validateFileMetadata({
          filename: 'notes.pdf',
          mimeType: 'image/png',
          fileSize: 1024,
        }),
      { code: 'MIME_MISMATCH' }
    );

    assert.throws(
      () =>
        validateFileMetadata({
          filename: 'notes.pdf',
          mimeType: 'application/pdf',
          fileSize: 100 * 1024 * 1024,
        }),
      { code: 'INVALID_FILE_SIZE' }
    );

    const ok = validateFileMetadata({
      filename: '../../OS Unit 1!.pdf',
      mimeType: 'application/pdf',
      fileSize: 2048,
    });
    assert.equal(ok.ext, 'PDF');
    assert.equal(sanitizeFilename('../../OS Unit 1!.pdf'), 'OS_Unit_1_.pdf');
  });

  it('Malware hook flags EICAR test signature', async () => {
    await assert.rejects(
      () =>
        scanFileHook({
          buffer: Buffer.from(
            'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
          ),
          filename: 'test.txt',
        }),
      { code: 'MALWARE_DETECTED' }
    );
  });

  it('Access service enforces PRIVATE, REMOVED, and PUBLIC visibility rules', async () => {
    const privateRes = { id: 1, ownerId: 10, visibility: 'PRIVATE', status: 'ACTIVE' };
    await assert.rejects(
      () => canUserAccessResource({ resource: privateRes, user: { id: 20, role: 'STUDENT' } }),
      { code: 'FORBIDDEN' }
    );

    const ownerCheck = await canUserAccessResource({
      resource: privateRes,
      user: { id: 10, role: 'STUDENT' },
    });
    assert.equal(ownerCheck.allowed, true);

    const removedRes = { id: 2, ownerId: 10, visibility: 'PUBLIC', status: 'REMOVED' };
    await assert.rejects(
      () => canUserAccessResource({ resource: removedRes, user: { id: 20, role: 'STUDENT' } }),
      { code: 'RESOURCE_REMOVED' }
    );
  });

  it('Razorpay HMAC-SHA256 verification succeeds for valid signatures and fails on tampering', () => {
    const secret = 'test_rp_secret_123';
    const payload = 'order_ABC123|pay_XYZ789';
    const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    assert.equal(verifyHmacSha256(payload, validSig, secret), true);
    assert.equal(verifyHmacSha256('order_ABC123|pay_TAMPERED', validSig, secret), false);
  });
});

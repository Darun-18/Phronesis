import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';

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

describe('Phase 1 System API', () => {
  it('GET /api/health returns 200 and service metadata', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.data.service, 'smart-college-notebook-api');
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.phase, 1);
  });

  it('GET /api/meta returns supported file types and visibility levels', async () => {
    const res = await fetch(`${baseUrl}/api/meta`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.ok(body.data.supportedFileTypes.includes('pdf'));
    assert.deepEqual(body.data.visibilityLevels, ['PRIVATE', 'COLLEGE', 'PUBLIC', 'LINK']);
  });

  it('GET /api/non-existent returns structured 404 JSON', async () => {
    const res = await fetch(`${baseUrl}/api/non-existent`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
  });
});

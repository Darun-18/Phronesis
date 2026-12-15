/**
 * Live End-to-End 13-Step Scenario Test (Requires configured MySQL DATABASE_URL + migrated & seeded DB)
 * Run: node tests/e2e-scenario.js
 */
import assert from 'node:assert/strict';
import app from '../app.js';
import { prisma } from '../config/prisma.js';

if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('USER:PASSWORD')) {
  console.error('ERROR: Set a valid MySQL DATABASE_URL in backend/.env and run prisma migrate/seed first.');
  process.exit(1);
}

const server = app.listen(0);
const { port } = server.address();
const base = `http://127.0.0.1:${port}/api`;

const request = async (path, { method = 'GET', body, cookie, headers = {} } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body && !(body instanceof Buffer) ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body instanceof Buffer ? body : body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: setCookie ? setCookie.split(';')[0] : cookie };
};

try {
  const stamp = Date.now();
  // 1 & 2 & 3: Student A & Student B register with different colleges
  const collegesRes = await request('/colleges');
  const colleges = collegesRes.data.data.colleges;
  assert.ok(colleges.length >= 2, 'Run prisma db seed first');

  const regA = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Student A',
      email: `studenta_${stamp}@example.com`,
      password: 'Password123!',
      confirmPassword: 'Password123!',
      collegeId: colleges[0].id,
      currentSemester: 4,
    },
  });
  assert.equal(regA.status, 201);
  const cookieA = regA.cookie;

  const regB = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Student B',
      email: `studentb_${stamp}@example.com`,
      password: 'Password123!',
      confirmPassword: 'Password123!',
      collegeId: colleges[1].id,
      currentSemester: 4,
    },
  });
  assert.equal(regB.status, 201);
  const cookieB = regB.cookie;

  // Duplicate email check
  const dupReg = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Dup',
      email: `studenta_${stamp}@example.com`,
      password: 'Password123!',
      confirmPassword: 'Password123!',
    },
  });
  assert.equal(dupReg.status, 409);

  // 4: Student A creates personal folder
  const folderRes = await request('/folders', {
    method: 'POST',
    cookie: cookieA,
    body: { name: 'OS Exam Notes' },
  });
  assert.equal(folderRes.status, 201);
  const folderId = folderRes.data.data.folder.id;

  // 5: Student A uploads a PDF (starts PRIVATE)
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
  const initUp = await request('/resources/upload', {
    method: 'POST',
    cookie: cookieA,
    body: {
      title: `Deadlock Prevention Notes ${stamp}`,
      description: 'Unit 2 OS summary',
      filename: 'deadlock-notes.pdf',
      mimeType: 'application/pdf',
      fileSize: pdfBytes.length,
      folderId,
    },
  });
  assert.equal(initUp.status, 201);
  const resourceId = initUp.data.data.resourceId;

  const putRes = await request(`/resources/local-upload/${resourceId}`, {
    method: 'PUT',
    cookie: cookieA,
    body: pdfBytes,
    headers: { 'Content-Type': 'application/pdf' },
  });
  assert.equal(putRes.status, 200);

  const compRes = await request(`/resources/${resourceId}/complete`, {
    method: 'POST',
    cookie: cookieA,
    body: {},
  });
  assert.equal(compRes.status, 200);

  // 6: Student B cannot access private PDF
  const bPrivateAttempt = await request(`/resources/${resourceId}`, { cookie: cookieB });
  assert.equal(bPrivateAttempt.status, 403);

  // 7: Student A publishes PDF
  const pubRes = await request(`/resources/${resourceId}/visibility`, {
    method: 'PATCH',
    cookie: cookieA,
    body: { visibility: 'PUBLIC', uploaderDeclaredOk: true },
  });
  assert.equal(pubRes.status, 200);

  // 8: Student B searches shared library
  const searchRes = await request(`/resources/shared?q=${stamp}`, { cookie: cookieB });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.data.items.length, 1);

  // 9: Student B saves to notebook (reference, no duplicate file)
  const saveRes = await request(`/resources/${resourceId}/save`, {
    method: 'POST',
    cookie: cookieB,
    body: {},
  });
  assert.equal(saveRes.status, 201);

  // 10: Student A uploads a new version
  const v2Init = await request(`/resources/${resourceId}/versions`, {
    method: 'POST',
    cookie: cookieA,
    body: {
      filename: 'deadlock-notes-v2.pdf',
      mimeType: 'application/pdf',
      fileSize: pdfBytes.length,
      changeNote: 'Added Banker algorithm solved example',
    },
  });
  assert.equal(v2Init.status, 201);
  const vKey = v2Init.data.data.versionStorageKey;

  await request(`/resources/local-upload/${resourceId}?versionKey=${encodeURIComponent(vKey)}`, {
    method: 'PUT',
    cookie: cookieA,
    body: pdfBytes,
    headers: { 'Content-Type': 'application/pdf' },
  });

  const v2Comp = await request(`/resources/${resourceId}/versions/complete`, {
    method: 'POST',
    cookie: cookieA,
    body: { versionStorageKey: vKey, changeNote: 'Added Banker algorithm solved example' },
  });
  assert.equal(v2Comp.status, 200);
  assert.equal(v2Comp.data.data.notifiedSubscribers, 1);

  // 11: Student B receives update notification
  const notifRes = await request('/users/notifications', { cookie: cookieB });
  assert.equal(notifRes.status, 200);
  assert.ok(
    notifRes.data.data.notifications.some((n) => n.type === 'RESOURCE_VERSION_UPDATE')
  );

  // 12 & 13: Student A removes resource -> Student B can no longer access it
  const delRes = await request(`/resources/${resourceId}`, { method: 'DELETE', cookie: cookieA });
  assert.equal(delRes.status, 200);

  const bAfterDelete = await request(`/resources/${resourceId}`, { cookie: cookieB });
  assert.equal(bAfterDelete.status, 410);

  console.log('ALL 13 E2E SCENARIO STEPS PASSED!');
} finally {
  server.close();
  await prisma.$disconnect();
}

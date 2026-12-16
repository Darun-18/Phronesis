/**
 * Live Phase 2 Academic Management Integration Test (MySQL + RBAC + Cascading APIs)
 * Run: node tests/phase2-academic-live.js
 */
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import { prisma } from '../config/prisma.js';
import { signAuthToken } from '../middleware/authMiddleware.js';

const server = app.listen(0);
const { port } = server.address();
const base = `http://127.0.0.1:${port}/api`;

const request = async (path, { method = 'GET', body, cookie, token } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: setCookie ? setCookie.split(';')[0] : cookie };
};

const stamp = Date.now();
const createdIds = {
  userIds: [],
  collegeIds: [],
};

try {
  // Create temporary test Super Admin & College Admin users in DB
  const hash = await bcrypt.hash('AdminPass123!', 10);
  const superAdmin = await prisma.user.create({
    data: {
      name: 'Phase2 Test SuperAdmin',
      email: `p2_super_${stamp}@test.local`,
      passwordHash: hash,
      role: 'SUPER_ADMIN',
      emailVerified: true,
    },
  });
  createdIds.userIds.push(superAdmin.id);
  const superToken = signAuthToken(superAdmin);

  // 1. Super Admin creates a University
  const uniRes = await request('/admin/colleges', {
    method: 'POST',
    token: superToken,
    body: {
      name: `Phase2 Test University ${stamp}`,
      shortCode: `PTU${String(stamp).slice(-4)}`,
      institutionType: 'UNIVERSITY',
      location: 'Bengaluru',
      website: 'https://ptu-test.edu',
    },
  });
  assert.equal(uniRes.status, 201, `Expected 201 creating university, got ${JSON.stringify(uniRes.data)}`);
  const uniId = uniRes.data.data.college.id;
  createdIds.collegeIds.push(uniId);
  assert.equal(uniRes.data.data.college.institutionType, 'UNIVERSITY');

  // Super Admin creates a College affiliated with the University
  const colRes = await request('/admin/colleges', {
    method: 'POST',
    token: superToken,
    body: {
      name: `Phase2 Affiliated College ${stamp}`,
      shortCode: `PAC${String(stamp).slice(-4)}`,
      institutionType: 'COLLEGE',
      parentUniversityId: uniId,
      location: 'Mysuru',
    },
  });
  assert.equal(colRes.status, 201);
  const colId = colRes.data.data.college.id;
  createdIds.collegeIds.push(colId);

  // 2. Super Admin adds Department, Programme (auto-creating semesters), Course, SyllabusVersion, Subject, SubjectUnit
  const deptRes = await request('/admin/departments', {
    method: 'POST',
    token: superToken,
    body: { collegeId: uniId, name: 'Data Science', code: 'DS' },
  });
  assert.equal(deptRes.status, 201);
  const deptId = deptRes.data.data.department.id;

  const progRes = await request('/admin/programmes', {
    method: 'POST',
    token: superToken,
    body: {
      collegeId: uniId,
      departmentId: deptId,
      name: 'B.Tech Data Science',
      degreeType: 'B.Tech',
      durationYears: 4,
      autoCreateSemesters: true,
    },
  });
  assert.equal(progRes.status, 201);
  const progId = progRes.data.data.programme.id;

  const courseRes = await request('/admin/courses', {
    method: 'POST',
    token: superToken,
    body: { departmentId: deptId, programmeId: progId, name: 'DS Regular', code: 'DS-REG' },
  });
  assert.equal(courseRes.status, 201);
  const courseId = courseRes.data.data.course.id;

  const sylRes = await request('/admin/syllabus-versions', {
    method: 'POST',
    token: superToken,
    body: {
      collegeId: uniId,
      programmeId: progId,
      effectiveYear: 2026,
      title: 'Regulation 2026',
    },
  });
  assert.equal(sylRes.status, 201);
  const sylId = sylRes.data.data.syllabusVersion.id;

  const semsPublic = await request(`/semesters?programmeId=${progId}`);
  assert.equal(semsPublic.status, 200);
  assert.equal(semsPublic.data.data.semesters.length, 8);
  const sem3Id = semsPublic.data.data.semesters[2].id;

  const subRes = await request('/admin/subjects', {
    method: 'POST',
    token: superToken,
    body: {
      courseId,
      semesterId: sem3Id,
      syllabusVersionId: sylId,
      name: 'Statistical Learning',
      code: 'DS301',
    },
  });
  assert.equal(subRes.status, 201);
  const subjectId = subRes.data.data.subject.id;

  const unitRes = await request('/admin/units', {
    method: 'POST',
    token: superToken,
    body: {
      subjectId,
      unitNumber: 1,
      title: 'Linear Regression & Regularization',
      description: 'Ridge and Lasso basics',
    },
  });
  assert.equal(unitRes.status, 201);
  const unitId = unitRes.data.data.unit.id;

  // Update unit and search/filter admin list
  const unitPatch = await request(`/admin/units/${unitId}`, {
    method: 'PATCH',
    token: superToken,
    body: { title: 'Linear Regression & Ridge/Lasso' },
  });
  assert.equal(unitPatch.status, 200);

  const searchUnits = await request(`/admin/units?subjectId=${subjectId}&q=Ridge`, {
    token: superToken,
  });
  assert.equal(searchUnits.status, 200);
  assert.equal(searchUnits.data.data.units.length, 1);

  // 4, 5, 6. Public cascading endpoints return active hierarchy
  const publicColleges = await request('/colleges');
  assert.equal(publicColleges.status, 200);
  assert.ok(publicColleges.data.data.colleges.some((c) => c.id === uniId));

  const publicDepts = await request(`/departments?collegeId=${uniId}`);
  assert.equal(publicDepts.status, 200);
  assert.equal(publicDepts.data.data.departments.length, 1);
  assert.equal(publicDepts.data.data.departments[0].id, deptId);

  const publicProgs = await request(`/programmes?collegeId=${uniId}&departmentId=${deptId}`);
  assert.equal(publicProgs.status, 200);
  assert.equal(publicProgs.data.data.programmes.length, 1);
  assert.equal(publicProgs.data.data.programmes[0].id, progId);

  const publicCourses = await request(`/courses?programmeId=${progId}`);
  assert.equal(publicCourses.status, 200);
  assert.equal(publicCourses.data.data.courses.length, 1);
  assert.equal(publicCourses.data.data.courses[0].id, courseId);

  // 7. Student registration persists academic selection in MySQL
  const regStudent = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Phase2 Test Student',
      email: `p2_student_${stamp}@test.local`,
      password: 'Password123!',
      confirmPassword: 'Password123!',
      collegeId: uniId,
      departmentId: deptId,
      programmeId: progId,
      courseId,
      currentSemester: 3,
    },
  });
  assert.equal(regStudent.status, 201);
  const studentId = regStudent.data.data.user.id;
  createdIds.userIds.push(studentId);
  const studentCookie = regStudent.cookie;

  const dbMembership = await prisma.collegeMembership.findUnique({
    where: { userId_collegeId: { userId: studentId, collegeId: uniId } },
  });
  assert.ok(dbMembership, 'CollegeMembership should persist in MySQL');
  assert.equal(dbMembership.departmentId, deptId);
  assert.equal(dbMembership.programmeId, progId);
  assert.equal(dbMembership.courseId, courseId);
  assert.equal(dbMembership.currentSemester, 3);

  // 3. Student cannot modify academic structures (403 FORBIDDEN)
  const studentMutateCollege = await request('/admin/colleges', {
    method: 'POST',
    cookie: studentCookie,
    body: { name: 'Unauthorized Uni', institutionType: 'UNIVERSITY' },
  });
  assert.equal(studentMutateCollege.status, 403);

  const studentMutateDept = await request('/admin/departments', {
    method: 'POST',
    cookie: studentCookie,
    body: { collegeId: uniId, name: 'Hacked Dept' },
  });
  assert.equal(studentMutateDept.status, 403);

  // College Admin scoped check: assigned to colId cannot modify uniId
  const colAdmin = await prisma.user.create({
    data: {
      name: 'Phase2 CollegeAdmin',
      email: `p2_coladmin_${stamp}@test.local`,
      passwordHash: hash,
      role: 'COLLEGE_ADMIN',
      emailVerified: true,
      memberships: {
        create: { collegeId: colId, isPrimary: true, verificationStatus: 'VERIFIED' },
      },
    },
  });
  createdIds.userIds.push(colAdmin.id);
  const colAdminToken = signAuthToken(colAdmin);

  const crossCollegeAttempt = await request('/admin/departments', {
    method: 'POST',
    token: colAdminToken,
    body: { collegeId: uniId, name: 'Cross College Dept' },
  });
  assert.equal(crossCollegeAttempt.status, 403);

  const ownCollegeDept = await request('/admin/departments', {
    method: 'POST',
    token: colAdminToken,
    body: { collegeId: colId, name: 'Own College Dept' },
  });
  assert.equal(ownCollegeDept.status, 201);

  // 8. Inactive institutions cannot be listed or selected
  const deactivateUni = await request(`/admin/colleges/${uniId}/status`, {
    method: 'PATCH',
    token: superToken,
    body: { isActive: false },
  });
  assert.equal(deactivateUni.status, 200);
  assert.equal(deactivateUni.data.data.college.isActive, false);

  const publicAfterDeactivate = await request('/colleges');
  assert.equal(publicAfterDeactivate.data.data.colleges.some((c) => c.id === uniId), false);

  const deptsAfterDeactivate = await request(`/departments?collegeId=${uniId}`);
  assert.equal(deptsAfterDeactivate.data.data.departments.length, 0);

  const registerInactiveAttempt = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Blocked Student',
      email: `p2_blocked_${stamp}@test.local`,
      password: 'Password123!',
      confirmPassword: 'Password123!',
      collegeId: uniId,
      currentSemester: 1,
    },
  });
  assert.equal(registerInactiveAttempt.status, 400);
  assert.equal(registerInactiveAttempt.data.error.code, 'INACTIVE_INSTITUTION');

  const profileInactiveAttempt = await request('/users/profile', {
    method: 'PATCH',
    cookie: studentCookie,
    body: { collegeId: uniId },
  });
  assert.equal(profileInactiveAttempt.status, 400);
  assert.equal(profileInactiveAttempt.data.error.code, 'INACTIVE_INSTITUTION');

  console.log('ALL 8 PHASE 2 ACADEMIC MANAGEMENT TESTS PASSED!');
} finally {
  // Clean up only the temporary records created by this test run
  if (createdIds.userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdIds.userIds } } });
  }
  if (createdIds.collegeIds.length > 0) {
    await prisma.college.deleteMany({ where: { id: { in: createdIds.collegeIds } } });
  }
  server.close();
  await prisma.$disconnect();
}

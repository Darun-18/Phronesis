import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  collegeCreateSchema,
  courseCreateSchema,
  departmentCreateSchema,
  programmeCreateSchema,
  semesterCreateSchema,
  subjectCreateSchema,
  syllabusVersionCreateSchema,
  toggleActiveSchema,
  unitCreateSchema,
} from '../validators/academicValidators.js';
import { registerSchema } from '../validators/authValidators.js';

describe('Phase 2 Academic Validators', () => {
  it('validates university and college creation payloads', () => {
    const uni = collegeCreateSchema.safeParse({
      name: 'Test Technical University',
      shortCode: 'TTU',
      institutionType: 'UNIVERSITY',
      location: 'Chennai',
      website: 'https://ttu.edu',
    });
    assert.equal(uni.success, true);
    assert.equal(uni.data.institutionType, 'UNIVERSITY');

    const badUrl = collegeCreateSchema.safeParse({
      name: 'Bad College',
      website: 'ftp://invalid.example',
    });
    assert.equal(badUrl.success, false);
  });

  it('validates department, programme, course, semester, syllabus, subject, and unit schemas', () => {
    assert.equal(
      departmentCreateSchema.safeParse({ collegeId: 1, name: 'Computer Science', code: 'CSE' }).success,
      true
    );
    assert.equal(
      programmeCreateSchema.safeParse({
        collegeId: 1,
        departmentId: 1,
        name: 'B.Tech AI',
        degreeType: 'B.Tech',
        durationYears: 4,
      }).success,
      true
    );
    assert.equal(
      courseCreateSchema.safeParse({ departmentId: 1, programmeId: 1, name: 'AI Core', code: 'AIC' })
        .success,
      true
    );
    assert.equal(
      semesterCreateSchema.safeParse({ programmeId: 1, number: 3, label: 'Semester 3' }).success,
      true
    );
    assert.equal(
      syllabusVersionCreateSchema.safeParse({
        collegeId: 1,
        programmeId: 1,
        effectiveYear: 2025,
        title: 'Regulation 2025',
      }).success,
      true
    );
    assert.equal(
      subjectCreateSchema.safeParse({
        courseId: 1,
        semesterId: 3,
        name: 'Machine Learning',
        code: 'AI301',
      }).success,
      true
    );
    assert.equal(
      unitCreateSchema.safeParse({
        subjectId: 1,
        unitNumber: 1,
        title: 'Supervised Learning',
      }).success,
      true
    );
    assert.equal(toggleActiveSchema.safeParse({ isActive: false }).success, true);
  });

  it('registerSchema accepts optional courseId', () => {
    const res = registerSchema.safeParse({
      name: 'Student C',
      email: 'studentc@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      collegeId: 1,
      departmentId: 1,
      programmeId: 1,
      courseId: 1,
      currentSemester: 4,
    });
    assert.equal(res.success, true);
    assert.equal(res.data.courseId, 1);
  });
});

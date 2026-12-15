import { prisma } from '../config/prisma.js';
import { asyncHandler } from '../utils/errors.js';

export const listColleges = asyncHandler(async (req, res) => {
  const q = req.query.q?.trim();
  const colleges = await prisma.college.findMany({
    where: q ? { name: { contains: q } } : undefined,
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: { colleges } });
});

export const listDepartments = asyncHandler(async (req, res) => {
  const collegeId = req.query.collegeId ? Number.parseInt(req.query.collegeId, 10) : undefined;
  const departments = await prisma.department.findMany({
    where: collegeId ? { collegeId } : undefined,
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: { departments } });
});

export const listProgrammes = asyncHandler(async (req, res) => {
  const collegeId = req.query.collegeId ? Number.parseInt(req.query.collegeId, 10) : undefined;
  const departmentId = req.query.departmentId
    ? Number.parseInt(req.query.departmentId, 10)
    : undefined;
  const programmes = await prisma.academicProgramme.findMany({
    where: {
      ...(collegeId ? { collegeId } : {}),
      ...(departmentId ? { departmentId } : {}),
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: { programmes } });
});

export const listCourses = asyncHandler(async (req, res) => {
  const departmentId = req.query.departmentId
    ? Number.parseInt(req.query.departmentId, 10)
    : undefined;
  const programmeId = req.query.programmeId
    ? Number.parseInt(req.query.programmeId, 10)
    : undefined;

  const courses = await prisma.course.findMany({
    where: {
      ...(departmentId ? { departmentId } : {}),
      ...(programmeId ? { programmeId } : {}),
    },
    include: { department: true, programme: true },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: { courses } });
});

export const listSemesters = asyncHandler(async (req, res) => {
  const programmeId = req.query.programmeId
    ? Number.parseInt(req.query.programmeId, 10)
    : undefined;
  const semesters = await prisma.semester.findMany({
    where: programmeId ? { programmeId } : undefined,
    orderBy: { number: 'asc' },
  });
  res.json({ success: true, data: { semesters } });
});

export const listSubjects = asyncHandler(async (req, res) => {
  const courseId = req.query.courseId ? Number.parseInt(req.query.courseId, 10) : undefined;
  const semesterId = req.query.semesterId ? Number.parseInt(req.query.semesterId, 10) : undefined;
  const collegeId = req.query.collegeId ? Number.parseInt(req.query.collegeId, 10) : undefined;

  const subjects = await prisma.subject.findMany({
    where: {
      ...(courseId ? { courseId } : {}),
      ...(semesterId ? { semesterId } : {}),
      ...(collegeId ? { course: { programme: { collegeId } } } : {}),
    },
    include: {
      semester: true,
      course: { include: { programme: { include: { college: true } }, department: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: { subjects } });
});

export const listSubjectUnits = asyncHandler(async (req, res) => {
  const subjectId = Number.parseInt(req.params.id, 10);
  const units = await prisma.subjectUnit.findMany({
    where: { subjectId },
    orderBy: { unitNumber: 'asc' },
  });
  res.json({ success: true, data: { units } });
});

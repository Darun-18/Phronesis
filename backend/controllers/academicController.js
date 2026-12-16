import { prisma } from '../config/prisma.js';
import { asyncHandler } from '../utils/errors.js';

export const listColleges = asyncHandler(async (req, res) => {
  const q = req.query.q?.trim();
  const institutionType = req.query.institutionType?.trim();
  const colleges = await prisma.college.findMany({
    where: {
      isActive: true,
      ...(institutionType ? { institutionType } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { shortCode: { contains: q } },
              { location: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      parentUniversity: { select: { id: true, name: true, shortCode: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: { colleges } });
});

export const listDepartments = asyncHandler(async (req, res) => {
  const collegeId = req.query.collegeId ? Number.parseInt(req.query.collegeId, 10) : undefined;
  const departments = await prisma.department.findMany({
    where: {
      isActive: true,
      college: { isActive: true },
      ...(collegeId ? { collegeId } : {}),
    },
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
      isActive: true,
      college: { isActive: true },
      department: { isActive: true },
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
      isActive: true,
      department: { isActive: true },
      programme: { isActive: true, college: { isActive: true } },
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
    where: {
      isActive: true,
      programme: { isActive: true, college: { isActive: true } },
      ...(programmeId ? { programmeId } : {}),
    },
    orderBy: { number: 'asc' },
  });
  res.json({ success: true, data: { semesters } });
});

export const listSyllabusVersions = asyncHandler(async (req, res) => {
  const collegeId = req.query.collegeId ? Number.parseInt(req.query.collegeId, 10) : undefined;
  const programmeId = req.query.programmeId
    ? Number.parseInt(req.query.programmeId, 10)
    : undefined;
  const syllabusVersions = await prisma.syllabusVersion.findMany({
    where: {
      isActive: true,
      college: { isActive: true },
      programme: { isActive: true },
      ...(collegeId ? { collegeId } : {}),
      ...(programmeId ? { programmeId } : {}),
    },
    orderBy: [{ effectiveYear: 'desc' }, { title: 'asc' }],
  });
  res.json({ success: true, data: { syllabusVersions } });
});

export const listSubjects = asyncHandler(async (req, res) => {
  const courseId = req.query.courseId ? Number.parseInt(req.query.courseId, 10) : undefined;
  const semesterId = req.query.semesterId ? Number.parseInt(req.query.semesterId, 10) : undefined;
  const collegeId = req.query.collegeId ? Number.parseInt(req.query.collegeId, 10) : undefined;

  const subjects = await prisma.subject.findMany({
    where: {
      isActive: true,
      semester: { isActive: true },
      course: {
        isActive: true,
        programme: {
          isActive: true,
          college: { isActive: true },
          ...(collegeId ? { collegeId } : {}),
        },
      },
      ...(courseId ? { courseId } : {}),
      ...(semesterId ? { semesterId } : {}),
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
    where: {
      subjectId,
      isActive: true,
      subject: { isActive: true },
    },
    orderBy: { unitNumber: 'asc' },
  });
  res.json({ success: true, data: { units } });
});

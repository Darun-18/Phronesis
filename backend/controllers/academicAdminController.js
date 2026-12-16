import { prisma } from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';

const parseId = (raw) => {
  const id = Number.parseInt(raw, 10);
  if (Number.isNaN(id) || id <= 0) {
    throw new AppError('Invalid identifier', 400, 'INVALID_ID');
  }
  return id;
};

const parsePagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit || '20', 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const parseBoolFilter = (val) => {
  if (val === 'true' || val === true) return true;
  if (val === 'false' || val === false) return false;
  return undefined;
};

const resolveAdminCollegeScope = async (user) => {
  if (user.role === 'SUPER_ADMIN') return null;
  const memberships = await prisma.collegeMembership.findMany({
    where: { userId: user.id },
    select: { collegeId: true },
  });
  const ids = memberships.map((m) => m.collegeId);
  if (ids.length === 0) {
    throw new AppError(
      'College administrator is not assigned to any institution',
      403,
      'COLLEGE_SCOPE_REQUIRED'
    );
  }
  return ids;
};

const assertCollegeScope = async (user, collegeId) => {
  if (user.role === 'SUPER_ADMIN') return;
  const allowed = await resolveAdminCollegeScope(user);
  if (!allowed.includes(Number(collegeId))) {
    throw new AppError(
      'You can only manage academic structures within your assigned institution',
      403,
      'FORBIDDEN_COLLEGE_SCOPE'
    );
  }
};

const buildPaginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

/* ================= 1. COLLEGES & UNIVERSITIES ================= */

export const adminListColleges = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const institutionType = req.query.institutionType?.trim();
  const verificationStatus = req.query.verificationStatus?.trim();
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(scope ? { id: { in: scope } } : {}),
    ...(institutionType ? { institutionType } : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { shortCode: { contains: q } },
            { location: { contains: q } },
          ],
        }
      : {}),
  };

  const [colleges, total] = await Promise.all([
    prisma.college.findMany({
      where,
      include: {
        parentUniversity: { select: { id: true, name: true, shortCode: true } },
        _count: { select: { departments: true, programmes: true, memberships: true } },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.college.count({ where }),
  ]);

  res.json({
    success: true,
    data: { colleges, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateCollege = asyncHandler(async (req, res) => {
  if (req.body.parentUniversityId) {
    const parent = await prisma.college.findUnique({ where: { id: req.body.parentUniversityId } });
    if (!parent) {
      throw new AppError('Parent university not found', 404, 'PARENT_UNIVERSITY_NOT_FOUND');
    }
  }
  const college = await prisma.college.create({
    data: req.body,
    include: { parentUniversity: { select: { id: true, name: true, shortCode: true } } },
  });
  res.status(201).json({ success: true, data: { college } });
});

export const adminUpdateCollege = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (req.body.parentUniversityId === id) {
    throw new AppError('An institution cannot be its own parent university', 400, 'INVALID_PARENT');
  }
  if (req.body.parentUniversityId) {
    const parent = await prisma.college.findUnique({ where: { id: req.body.parentUniversityId } });
    if (!parent) {
      throw new AppError('Parent university not found', 404, 'PARENT_UNIVERSITY_NOT_FOUND');
    }
  }
  const college = await prisma.college.update({
    where: { id },
    data: req.body,
    include: { parentUniversity: { select: { id: true, name: true, shortCode: true } } },
  });
  res.json({ success: true, data: { college } });
});

export const adminToggleCollegeStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const college = await prisma.college.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { college } });
});

/* ================= 2. DEPARTMENTS ================= */

export const adminListDepartments = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  if (collegeId && scope && !scope.includes(collegeId)) {
    throw new AppError('Forbidden for requested institution', 403, 'FORBIDDEN_COLLEGE_SCOPE');
  }

  const where = {
    ...(collegeId ? { collegeId } : scope ? { collegeId: { in: scope } } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { code: { contains: q } }] } : {}),
  };

  const [departments, total] = await Promise.all([
    prisma.department.findMany({
      where,
      include: {
        college: { select: { id: true, name: true, shortCode: true, isActive: true } },
        _count: { select: { programmes: true, courses: true } },
      },
      orderBy: [{ college: { name: 'asc' } }, { name: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.department.count({ where }),
  ]);

  res.json({
    success: true,
    data: { departments, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateDepartment = asyncHandler(async (req, res) => {
  await assertCollegeScope(req.user, req.body.collegeId);
  const college = await prisma.college.findUnique({ where: { id: req.body.collegeId } });
  if (!college) throw new AppError('Institution not found', 404, 'INSTITUTION_NOT_FOUND');

  const department = await prisma.department.create({
    data: req.body,
    include: { college: { select: { id: true, name: true, shortCode: true } } },
  });
  res.status(201).json({ success: true, data: { department } });
});

export const adminUpdateDepartment = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) throw new AppError('Department not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, req.body.collegeId || existing.collegeId);

  const department = await prisma.department.update({
    where: { id },
    data: req.body,
    include: { college: { select: { id: true, name: true, shortCode: true } } },
  });
  res.json({ success: true, data: { department } });
});

export const adminToggleDepartmentStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) throw new AppError('Department not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.collegeId);

  const department = await prisma.department.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { department } });
});

/* ================= 3. ACADEMIC PROGRAMMES ================= */

export const adminListProgrammes = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const departmentId = req.query.departmentId ? parseId(req.query.departmentId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(collegeId ? { collegeId } : scope ? { collegeId: { in: scope } } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { degreeType: { contains: q } }] } : {}),
  };

  const [programmes, total] = await Promise.all([
    prisma.academicProgramme.findMany({
      where,
      include: {
        college: { select: { id: true, name: true, shortCode: true } },
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { courses: true, semesters: true } },
      },
      orderBy: [{ name: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.academicProgramme.count({ where }),
  ]);

  res.json({
    success: true,
    data: { programmes, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateProgramme = asyncHandler(async (req, res) => {
  const { autoCreateSemesters, ...progData } = req.body;
  await assertCollegeScope(req.user, progData.collegeId);

  const dept = await prisma.department.findUnique({ where: { id: progData.departmentId } });
  if (!dept || dept.collegeId !== progData.collegeId) {
    throw new AppError(
      'Selected department does not belong to the chosen institution',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const programme = await prisma.$transaction(async (tx) => {
    const created = await tx.academicProgramme.create({
      data: progData,
      include: {
        college: { select: { id: true, name: true, shortCode: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });
    if (autoCreateSemesters) {
      const totalSems = progData.durationYears * 2;
      await tx.semester.createMany({
        data: Array.from({ length: totalSems }, (_, idx) => ({
          programmeId: created.id,
          number: idx + 1,
          label: `Semester ${idx + 1}`,
          isActive: true,
        })),
      });
    }
    return created;
  });

  res.status(201).json({ success: true, data: { programme } });
});

export const adminUpdateProgramme = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.academicProgramme.findUnique({ where: { id } });
  if (!existing) throw new AppError('Programme not found', 404, 'NOT_FOUND');

  const nextCollegeId = req.body.collegeId || existing.collegeId;
  const nextDepartmentId = req.body.departmentId || existing.departmentId;
  await assertCollegeScope(req.user, nextCollegeId);

  const dept = await prisma.department.findUnique({ where: { id: nextDepartmentId } });
  if (!dept || dept.collegeId !== nextCollegeId) {
    throw new AppError('Department does not belong to institution', 400, 'INVALID_ACADEMIC_HIERARCHY');
  }

  const programme = await prisma.academicProgramme.update({
    where: { id },
    data: req.body,
    include: {
      college: { select: { id: true, name: true, shortCode: true } },
      department: { select: { id: true, name: true, code: true } },
    },
  });
  res.json({ success: true, data: { programme } });
});

export const adminToggleProgrammeStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.academicProgramme.findUnique({ where: { id } });
  if (!existing) throw new AppError('Programme not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.collegeId);

  const programme = await prisma.academicProgramme.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { programme } });
});

/* ================= 4. COURSES ================= */

export const adminListCourses = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const departmentId = req.query.departmentId ? parseId(req.query.departmentId) : undefined;
  const programmeId = req.query.programmeId ? parseId(req.query.programmeId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(collegeId
      ? { programme: { collegeId } }
      : scope
        ? { programme: { collegeId: { in: scope } } }
        : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(programmeId ? { programmeId } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { code: { contains: q } }] } : {}),
  };

  const [courses, total] = await Promise.all([
    prisma.course.findMany({
      where,
      include: {
        department: { select: { id: true, name: true, collegeId: true } },
        programme: {
          select: {
            id: true,
            name: true,
            collegeId: true,
            college: { select: { id: true, name: true, shortCode: true } },
          },
        },
        _count: { select: { subjects: true } },
      },
      orderBy: { name: 'asc' },
      skip,
      take: limit,
    }),
    prisma.course.count({ where }),
  ]);

  res.json({
    success: true,
    data: { courses, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateCourse = asyncHandler(async (req, res) => {
  const prog = await prisma.academicProgramme.findUnique({ where: { id: req.body.programmeId } });
  if (!prog) throw new AppError('Programme not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, prog.collegeId);

  if (prog.departmentId !== req.body.departmentId) {
    throw new AppError(
      'Course department must match the selected programme department',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const course = await prisma.course.create({
    data: req.body,
    include: {
      department: { select: { id: true, name: true } },
      programme: { select: { id: true, name: true } },
    },
  });
  res.status(201).json({ success: true, data: { course } });
});

export const adminUpdateCourse = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.course.findUnique({
    where: { id },
    include: { programme: { select: { collegeId: true, departmentId: true } } },
  });
  if (!existing) throw new AppError('Course not found', 404, 'NOT_FOUND');

  const nextProgId = req.body.programmeId || existing.programmeId;
  const prog = await prisma.academicProgramme.findUnique({ where: { id: nextProgId } });
  if (!prog) throw new AppError('Programme not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, prog.collegeId);

  const nextDeptId = req.body.departmentId || existing.departmentId;
  if (prog.departmentId !== nextDeptId) {
    throw new AppError(
      'Course department must match the selected programme department',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const course = await prisma.course.update({
    where: { id },
    data: req.body,
    include: {
      department: { select: { id: true, name: true } },
      programme: { select: { id: true, name: true } },
    },
  });
  res.json({ success: true, data: { course } });
});

export const adminToggleCourseStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.course.findUnique({
    where: { id },
    include: { programme: { select: { collegeId: true } } },
  });
  if (!existing) throw new AppError('Course not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.programme.collegeId);

  const course = await prisma.course.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { course } });
});

/* ================= 5. SEMESTERS ================= */

export const adminListSemesters = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const programmeId = req.query.programmeId ? parseId(req.query.programmeId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(collegeId
      ? { programme: { collegeId } }
      : scope
        ? { programme: { collegeId: { in: scope } } }
        : {}),
    ...(programmeId ? { programmeId } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { label: { contains: q } } : {}),
  };

  const [semesters, total] = await Promise.all([
    prisma.semester.findMany({
      where,
      include: {
        programme: {
          select: {
            id: true,
            name: true,
            college: { select: { id: true, name: true, shortCode: true } },
          },
        },
        _count: { select: { subjects: true } },
      },
      orderBy: [{ programmeId: 'asc' }, { number: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.semester.count({ where }),
  ]);

  res.json({
    success: true,
    data: { semesters, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateSemester = asyncHandler(async (req, res) => {
  const prog = await prisma.academicProgramme.findUnique({ where: { id: req.body.programmeId } });
  if (!prog) throw new AppError('Programme not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, prog.collegeId);

  const semester = await prisma.semester.create({
    data: req.body,
    include: { programme: { select: { id: true, name: true } } },
  });
  res.status(201).json({ success: true, data: { semester } });
});

export const adminUpdateSemester = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.semester.findUnique({
    where: { id },
    include: { programme: { select: { collegeId: true } } },
  });
  if (!existing) throw new AppError('Semester not found', 404, 'NOT_FOUND');

  const nextProgId = req.body.programmeId || existing.programmeId;
  const prog = await prisma.academicProgramme.findUnique({ where: { id: nextProgId } });
  if (!prog) throw new AppError('Programme not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, prog.collegeId);

  const semester = await prisma.semester.update({
    where: { id },
    data: req.body,
    include: { programme: { select: { id: true, name: true } } },
  });
  res.json({ success: true, data: { semester } });
});

export const adminToggleSemesterStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.semester.findUnique({
    where: { id },
    include: { programme: { select: { collegeId: true } } },
  });
  if (!existing) throw new AppError('Semester not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.programme.collegeId);

  const semester = await prisma.semester.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { semester } });
});

/* ================= 6. SYLLABUS VERSIONS ================= */

export const adminListSyllabusVersions = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const programmeId = req.query.programmeId ? parseId(req.query.programmeId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(collegeId ? { collegeId } : scope ? { collegeId: { in: scope } } : {}),
    ...(programmeId ? { programmeId } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { title: { contains: q } } : {}),
  };

  const [syllabusVersions, total] = await Promise.all([
    prisma.syllabusVersion.findMany({
      where,
      include: {
        college: { select: { id: true, name: true, shortCode: true } },
        programme: { select: { id: true, name: true } },
        _count: { select: { subjects: true } },
      },
      orderBy: [{ effectiveYear: 'desc' }, { title: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.syllabusVersion.count({ where }),
  ]);

  res.json({
    success: true,
    data: { syllabusVersions, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateSyllabusVersion = asyncHandler(async (req, res) => {
  await assertCollegeScope(req.user, req.body.collegeId);
  const prog = await prisma.academicProgramme.findUnique({ where: { id: req.body.programmeId } });
  if (!prog || prog.collegeId !== req.body.collegeId) {
    throw new AppError(
      'Selected programme does not belong to the chosen institution',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const syllabusVersion = await prisma.syllabusVersion.create({
    data: req.body,
    include: {
      college: { select: { id: true, name: true, shortCode: true } },
      programme: { select: { id: true, name: true } },
    },
  });
  res.status(201).json({ success: true, data: { syllabusVersion } });
});

export const adminUpdateSyllabusVersion = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.syllabusVersion.findUnique({ where: { id } });
  if (!existing) throw new AppError('Syllabus version not found', 404, 'NOT_FOUND');

  const nextCollegeId = req.body.collegeId || existing.collegeId;
  const nextProgId = req.body.programmeId || existing.programmeId;
  await assertCollegeScope(req.user, nextCollegeId);

  const prog = await prisma.academicProgramme.findUnique({ where: { id: nextProgId } });
  if (!prog || prog.collegeId !== nextCollegeId) {
    throw new AppError(
      'Selected programme does not belong to the chosen institution',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const syllabusVersion = await prisma.syllabusVersion.update({
    where: { id },
    data: req.body,
    include: {
      college: { select: { id: true, name: true, shortCode: true } },
      programme: { select: { id: true, name: true } },
    },
  });
  res.json({ success: true, data: { syllabusVersion } });
});

export const adminToggleSyllabusVersionStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.syllabusVersion.findUnique({ where: { id } });
  if (!existing) throw new AppError('Syllabus version not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.collegeId);

  const syllabusVersion = await prisma.syllabusVersion.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { syllabusVersion } });
});

/* ================= 7. SUBJECTS ================= */

export const adminListSubjects = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const courseId = req.query.courseId ? parseId(req.query.courseId) : undefined;
  const semesterId = req.query.semesterId ? parseId(req.query.semesterId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(collegeId
      ? { course: { programme: { collegeId } } }
      : scope
        ? { course: { programme: { collegeId: { in: scope } } } }
        : {}),
    ...(courseId ? { courseId } : {}),
    ...(semesterId ? { semesterId } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { code: { contains: q } }] } : {}),
  };

  const [subjects, total] = await Promise.all([
    prisma.subject.findMany({
      where,
      include: {
        semester: { select: { id: true, number: true, label: true } },
        syllabusVersion: { select: { id: true, title: true, effectiveYear: true } },
        course: {
          select: {
            id: true,
            name: true,
            programme: {
              select: {
                id: true,
                name: true,
                college: { select: { id: true, name: true, shortCode: true } },
              },
            },
          },
        },
        _count: { select: { units: true } },
      },
      orderBy: { name: 'asc' },
      skip,
      take: limit,
    }),
    prisma.subject.count({ where }),
  ]);

  res.json({
    success: true,
    data: { subjects, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateSubject = asyncHandler(async (req, res) => {
  const [course, semester] = await Promise.all([
    prisma.course.findUnique({
      where: { id: req.body.courseId },
      include: { programme: { select: { id: true, collegeId: true } } },
    }),
    prisma.semester.findUnique({ where: { id: req.body.semesterId } }),
  ]);
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');
  if (!semester) throw new AppError('Semester not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, course.programme.collegeId);

  if (course.programmeId !== semester.programmeId) {
    throw new AppError(
      'Course and semester must belong to the same programme',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const subject = await prisma.subject.create({
    data: req.body,
    include: {
      course: { select: { id: true, name: true } },
      semester: { select: { id: true, number: true, label: true } },
      syllabusVersion: { select: { id: true, title: true, effectiveYear: true } },
    },
  });
  res.status(201).json({ success: true, data: { subject } });
});

export const adminUpdateSubject = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.subject.findUnique({
    where: { id },
    include: { course: { include: { programme: { select: { collegeId: true } } } } },
  });
  if (!existing) throw new AppError('Subject not found', 404, 'NOT_FOUND');

  const nextCourseId = req.body.courseId || existing.courseId;
  const nextSemesterId = req.body.semesterId || existing.semesterId;

  const [course, semester] = await Promise.all([
    prisma.course.findUnique({
      where: { id: nextCourseId },
      include: { programme: { select: { id: true, collegeId: true } } },
    }),
    prisma.semester.findUnique({ where: { id: nextSemesterId } }),
  ]);
  if (!course || !semester) throw new AppError('Course or semester not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, course.programme.collegeId);

  if (course.programmeId !== semester.programmeId) {
    throw new AppError(
      'Course and semester must belong to the same programme',
      400,
      'INVALID_ACADEMIC_HIERARCHY'
    );
  }

  const subject = await prisma.subject.update({
    where: { id },
    data: req.body,
    include: {
      course: { select: { id: true, name: true } },
      semester: { select: { id: true, number: true, label: true } },
      syllabusVersion: { select: { id: true, title: true, effectiveYear: true } },
    },
  });
  res.json({ success: true, data: { subject } });
});

export const adminToggleSubjectStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.subject.findUnique({
    where: { id },
    include: { course: { include: { programme: { select: { collegeId: true } } } } },
  });
  if (!existing) throw new AppError('Subject not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.course.programme.collegeId);

  const subject = await prisma.subject.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { subject } });
});

/* ================= 8. SUBJECT UNITS ================= */

export const adminListUnits = asyncHandler(async (req, res) => {
  const scope = await resolveAdminCollegeScope(req.user);
  const { page, limit, skip } = parsePagination(req.query);
  const q = req.query.q?.trim();
  const collegeId = req.query.collegeId ? parseId(req.query.collegeId) : undefined;
  const subjectId = req.query.subjectId ? parseId(req.query.subjectId) : undefined;
  const isActive = parseBoolFilter(req.query.isActive);

  const where = {
    ...(collegeId
      ? { subject: { course: { programme: { collegeId } } } }
      : scope
        ? { subject: { course: { programme: { collegeId: { in: scope } } } } }
        : {}),
    ...(subjectId ? { subjectId } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
  };

  const [units, total] = await Promise.all([
    prisma.subjectUnit.findMany({
      where,
      include: {
        subject: {
          select: {
            id: true,
            name: true,
            code: true,
            course: {
              select: {
                id: true,
                name: true,
                programme: {
                  select: { college: { select: { id: true, name: true, shortCode: true } } },
                },
              },
            },
          },
        },
      },
      orderBy: [{ subjectId: 'asc' }, { unitNumber: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.subjectUnit.count({ where }),
  ]);

  res.json({
    success: true,
    data: { units, pagination: buildPaginationMeta(page, limit, total) },
  });
});

export const adminCreateUnit = asyncHandler(async (req, res) => {
  const subject = await prisma.subject.findUnique({
    where: { id: req.body.subjectId },
    include: { course: { include: { programme: { select: { collegeId: true } } } } },
  });
  if (!subject) throw new AppError('Subject not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, subject.course.programme.collegeId);

  const unit = await prisma.subjectUnit.create({
    data: req.body,
    include: { subject: { select: { id: true, name: true, code: true } } },
  });
  res.status(201).json({ success: true, data: { unit } });
});

export const adminUpdateUnit = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.subjectUnit.findUnique({
    where: { id },
    include: { subject: { include: { course: { include: { programme: { select: { collegeId: true } } } } } } },
  });
  if (!existing) throw new AppError('Subject unit not found', 404, 'NOT_FOUND');

  const nextSubjectId = req.body.subjectId || existing.subjectId;
  const subject = await prisma.subject.findUnique({
    where: { id: nextSubjectId },
    include: { course: { include: { programme: { select: { collegeId: true } } } } },
  });
  if (!subject) throw new AppError('Subject not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, subject.course.programme.collegeId);

  const unit = await prisma.subjectUnit.update({
    where: { id },
    data: req.body,
    include: { subject: { select: { id: true, name: true, code: true } } },
  });
  res.json({ success: true, data: { unit } });
});

export const adminToggleUnitStatus = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await prisma.subjectUnit.findUnique({
    where: { id },
    include: { subject: { include: { course: { include: { programme: { select: { collegeId: true } } } } } } },
  });
  if (!existing) throw new AppError('Subject unit not found', 404, 'NOT_FOUND');
  await assertCollegeScope(req.user, existing.subject.course.programme.collegeId);

  const unit = await prisma.subjectUnit.update({
    where: { id },
    data: { isActive: req.body.isActive },
  });
  res.json({ success: true, data: { unit } });
});

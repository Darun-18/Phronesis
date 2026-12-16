import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

/**
 * Validates that selected academic hierarchy entities exist, are active,
 * and belong cleanly to their selected parents.
 */
export const validateAcademicSelection = async ({
  collegeId,
  departmentId,
  programmeId,
  courseId,
}) => {
  let resolvedCollegeId = collegeId || null;

  if (resolvedCollegeId) {
    const college = await prisma.college.findUnique({ where: { id: resolvedCollegeId } });
    if (!college) {
      throw new AppError('Selected institution was not found', 404, 'INSTITUTION_NOT_FOUND');
    }
    if (!college.isActive) {
      throw new AppError(
        'Selected institution is currently inactive and cannot be chosen',
        400,
        'INACTIVE_INSTITUTION'
      );
    }
  }

  if (departmentId) {
    const dept = await prisma.department.findUnique({
      where: { id: departmentId },
      include: { college: { select: { isActive: true } } },
    });
    if (!dept) {
      throw new AppError('Selected department was not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
    if (!dept.isActive || !dept.college.isActive) {
      throw new AppError('Selected department is inactive', 400, 'INACTIVE_DEPARTMENT');
    }
    if (resolvedCollegeId && dept.collegeId !== resolvedCollegeId) {
      throw new AppError(
        'Selected department does not belong to the chosen institution',
        400,
        'INVALID_ACADEMIC_HIERARCHY'
      );
    }
    resolvedCollegeId = resolvedCollegeId || dept.collegeId;
  }

  if (programmeId) {
    const prog = await prisma.academicProgramme.findUnique({
      where: { id: programmeId },
      include: {
        college: { select: { isActive: true } },
        department: { select: { isActive: true } },
      },
    });
    if (!prog) {
      throw new AppError('Selected academic programme was not found', 404, 'PROGRAMME_NOT_FOUND');
    }
    if (!prog.isActive || !prog.college.isActive || !prog.department.isActive) {
      throw new AppError('Selected academic programme is inactive', 400, 'INACTIVE_PROGRAMME');
    }
    if (resolvedCollegeId && prog.collegeId !== resolvedCollegeId) {
      throw new AppError(
        'Selected programme does not belong to the chosen institution',
        400,
        'INVALID_ACADEMIC_HIERARCHY'
      );
    }
    if (departmentId && prog.departmentId !== departmentId) {
      throw new AppError(
        'Selected programme does not belong to the chosen department',
        400,
        'INVALID_ACADEMIC_HIERARCHY'
      );
    }
    resolvedCollegeId = resolvedCollegeId || prog.collegeId;
  }

  if (courseId) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        department: { select: { isActive: true } },
        programme: { select: { isActive: true, collegeId: true } },
      },
    });
    if (!course) {
      throw new AppError('Selected course was not found', 404, 'COURSE_NOT_FOUND');
    }
    if (!course.isActive || !course.department.isActive || !course.programme.isActive) {
      throw new AppError('Selected course is inactive', 400, 'INACTIVE_COURSE');
    }
    if (programmeId && course.programmeId !== programmeId) {
      throw new AppError(
        'Selected course does not belong to the chosen programme',
        400,
        'INVALID_ACADEMIC_HIERARCHY'
      );
    }
    if (departmentId && course.departmentId !== departmentId) {
      throw new AppError(
        'Selected course does not belong to the chosen department',
        400,
        'INVALID_ACADEMIC_HIERARCHY'
      );
    }
    if (resolvedCollegeId && course.programme.collegeId !== resolvedCollegeId) {
      throw new AppError(
        'Selected course does not belong to the chosen institution',
        400,
        'INVALID_ACADEMIC_HIERARCHY'
      );
    }
    resolvedCollegeId = resolvedCollegeId || course.programme.collegeId;
  }

  return { resolvedCollegeId };
};

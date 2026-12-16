import { Router } from 'express';
import {
  getPlatformStats,
  listSettings,
  listUsers,
  updateSetting,
  updateUserRoleOrStatus,
  upsertPlan,
} from '../controllers/adminController.js';
import {
  adminCreateCollege,
  adminCreateCourse,
  adminCreateDepartment,
  adminCreateProgramme,
  adminCreateSemester,
  adminCreateSubject,
  adminCreateSyllabusVersion,
  adminCreateUnit,
  adminListColleges,
  adminListCourses,
  adminListDepartments,
  adminListProgrammes,
  adminListSemesters,
  adminListSubjects,
  adminListSyllabusVersions,
  adminListUnits,
  adminToggleCollegeStatus,
  adminToggleCourseStatus,
  adminToggleDepartmentStatus,
  adminToggleProgrammeStatus,
  adminToggleSemesterStatus,
  adminToggleSubjectStatus,
  adminToggleSyllabusVersionStatus,
  adminToggleUnitStatus,
  adminUpdateCollege,
  adminUpdateCourse,
  adminUpdateDepartment,
  adminUpdateProgramme,
  adminUpdateSemester,
  adminUpdateSubject,
  adminUpdateSyllabusVersion,
  adminUpdateUnit,
} from '../controllers/academicAdminController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  collegeCreateSchema,
  collegeUpdateSchema,
  courseCreateSchema,
  courseUpdateSchema,
  departmentCreateSchema,
  departmentUpdateSchema,
  programmeCreateSchema,
  programmeUpdateSchema,
  semesterCreateSchema,
  semesterUpdateSchema,
  subjectCreateSchema,
  subjectUpdateSchema,
  syllabusVersionCreateSchema,
  syllabusVersionUpdateSchema,
  toggleActiveSchema,
  unitCreateSchema,
  unitUpdateSchema,
} from '../validators/academicValidators.js';

const router = Router();

router.use(requireAuth, requireRole('SUPER_ADMIN', 'COLLEGE_ADMIN'));
router.get('/stats', getPlatformStats);
router.get('/users', requireRole('SUPER_ADMIN'), listUsers);
router.patch('/users/:id', requireRole('SUPER_ADMIN'), updateUserRoleOrStatus);
router.post('/plans', requireRole('SUPER_ADMIN'), upsertPlan);
router.get('/settings', requireRole('SUPER_ADMIN'), listSettings);
router.patch('/settings', requireRole('SUPER_ADMIN'), updateSetting);

// 1. Colleges & Universities (SUPER_ADMIN creates/updates/toggles; COLLEGE_ADMIN can read scoped)
router.get('/colleges', adminListColleges);
router.post('/colleges', requireRole('SUPER_ADMIN'), validateBody(collegeCreateSchema), adminCreateCollege);
router.patch('/colleges/:id', requireRole('SUPER_ADMIN'), validateBody(collegeUpdateSchema), adminUpdateCollege);
router.patch('/colleges/:id/status', requireRole('SUPER_ADMIN'), validateBody(toggleActiveSchema), adminToggleCollegeStatus);

// 2. Departments (SUPER_ADMIN global, COLLEGE_ADMIN scoped to own institution)
router.get('/departments', adminListDepartments);
router.post('/departments', validateBody(departmentCreateSchema), adminCreateDepartment);
router.patch('/departments/:id', validateBody(departmentUpdateSchema), adminUpdateDepartment);
router.patch('/departments/:id/status', validateBody(toggleActiveSchema), adminToggleDepartmentStatus);

// 3. Academic Programmes
router.get('/programmes', adminListProgrammes);
router.post('/programmes', validateBody(programmeCreateSchema), adminCreateProgramme);
router.patch('/programmes/:id', validateBody(programmeUpdateSchema), adminUpdateProgramme);
router.patch('/programmes/:id/status', validateBody(toggleActiveSchema), adminToggleProgrammeStatus);

// 4. Courses
router.get('/courses', adminListCourses);
router.post('/courses', validateBody(courseCreateSchema), adminCreateCourse);
router.patch('/courses/:id', validateBody(courseUpdateSchema), adminUpdateCourse);
router.patch('/courses/:id/status', validateBody(toggleActiveSchema), adminToggleCourseStatus);

// 5. Semesters
router.get('/semesters', adminListSemesters);
router.post('/semesters', validateBody(semesterCreateSchema), adminCreateSemester);
router.patch('/semesters/:id', validateBody(semesterUpdateSchema), adminUpdateSemester);
router.patch('/semesters/:id/status', validateBody(toggleActiveSchema), adminToggleSemesterStatus);

// 6. Syllabus Versions
router.get('/syllabus-versions', adminListSyllabusVersions);
router.post('/syllabus-versions', validateBody(syllabusVersionCreateSchema), adminCreateSyllabusVersion);
router.patch('/syllabus-versions/:id', validateBody(syllabusVersionUpdateSchema), adminUpdateSyllabusVersion);
router.patch('/syllabus-versions/:id/status', validateBody(toggleActiveSchema), adminToggleSyllabusVersionStatus);

// 7. Subjects
router.get('/subjects', adminListSubjects);
router.post('/subjects', validateBody(subjectCreateSchema), adminCreateSubject);
router.patch('/subjects/:id', validateBody(subjectUpdateSchema), adminUpdateSubject);
router.patch('/subjects/:id/status', validateBody(toggleActiveSchema), adminToggleSubjectStatus);

// 8. Subject Units
router.get('/units', adminListUnits);
router.post('/units', validateBody(unitCreateSchema), adminCreateUnit);
router.patch('/units/:id', validateBody(unitUpdateSchema), adminUpdateUnit);
router.patch('/units/:id/status', validateBody(toggleActiveSchema), adminToggleUnitStatus);

export default router;

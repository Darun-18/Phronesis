import { Router } from 'express';
import {
  listColleges,
  listCourses,
  listDepartments,
  listProgrammes,
  listSemesters,
  listSubjects,
  listSubjectUnits,
  listSyllabusVersions,
} from '../controllers/academicController.js';

const router = Router();

router.get('/colleges', listColleges);
router.get('/departments', listDepartments);
router.get('/programmes', listProgrammes);
router.get('/courses', listCourses);
router.get('/semesters', listSemesters);
router.get('/syllabus-versions', listSyllabusVersions);
router.get('/subjects', listSubjects);
router.get('/subjects/:id/units', listSubjectUnits);

export default router;

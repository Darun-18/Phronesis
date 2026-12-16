import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../services/api';

/**
 * Manages cascading academic selections:
 * College/University -> Department -> Programme -> Course & Semester.
 * Always fetches active records from backend APIs and clears invalid child selections on parent change.
 */
export function useAcademicCascade(initial = {}) {
  const [colleges, setColleges] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);

  const [selection, setSelection] = useState({
    collegeId: initial.collegeId ? String(initial.collegeId) : '',
    departmentId: initial.departmentId ? String(initial.departmentId) : '',
    programmeId: initial.programmeId ? String(initial.programmeId) : '',
    courseId: initial.courseId ? String(initial.courseId) : '',
    currentSemester: initial.currentSemester ? String(initial.currentSemester) : '1',
  });

  useEffect(() => {
    apiClient
      .get('/colleges')
      .then((res) => setColleges(res.data.data.colleges || []))
      .catch(() => setColleges([]));
  }, []);

  useEffect(() => {
    if (!selection.collegeId) {
      setDepartments([]);
      return;
    }
    apiClient
      .get(`/departments?collegeId=${encodeURIComponent(selection.collegeId)}`)
      .then((res) => setDepartments(res.data.data.departments || []))
      .catch(() => setDepartments([]));
  }, [selection.collegeId]);

  useEffect(() => {
    if (!selection.collegeId || !selection.departmentId) {
      setProgrammes([]);
      return;
    }
    apiClient
      .get(
        `/programmes?collegeId=${encodeURIComponent(selection.collegeId)}&departmentId=${encodeURIComponent(selection.departmentId)}`
      )
      .then((res) => setProgrammes(res.data.data.programmes || []))
      .catch(() => setProgrammes([]));
  }, [selection.collegeId, selection.departmentId]);

  useEffect(() => {
    if (!selection.programmeId) {
      setCourses([]);
      setSemesters([]);
      return;
    }
    apiClient
      .get(
        `/courses?programmeId=${encodeURIComponent(selection.programmeId)}${
          selection.departmentId ? `&departmentId=${encodeURIComponent(selection.departmentId)}` : ''
        }`
      )
      .then((res) => setCourses(res.data.data.courses || []))
      .catch(() => setCourses([]));

    apiClient
      .get(`/semesters?programmeId=${encodeURIComponent(selection.programmeId)}`)
      .then((res) => {
        const list = res.data.data.semesters || [];
        setSemesters(list);
        setSelection((prev) => {
          if (list.length === 0) return prev;
          const matches = list.some((s) => String(s.number) === String(prev.currentSemester));
          return matches ? prev : { ...prev, currentSemester: String(list[0].number) };
        });
      })
      .catch(() => setSemesters([]));
  }, [selection.programmeId, selection.departmentId]);

  const hydrate = useCallback((next) => {
    setSelection({
      collegeId: next.collegeId ? String(next.collegeId) : '',
      departmentId: next.departmentId ? String(next.departmentId) : '',
      programmeId: next.programmeId ? String(next.programmeId) : '',
      courseId: next.courseId ? String(next.courseId) : '',
      currentSemester: next.currentSemester ? String(next.currentSemester) : '1',
    });
  }, []);

  const setCollegeId = (collegeId) => {
    setDepartments([]);
    setProgrammes([]);
    setCourses([]);
    setSemesters([]);
    setSelection({
      collegeId,
      departmentId: '',
      programmeId: '',
      courseId: '',
      currentSemester: '1',
    });
  };

  const setDepartmentId = (departmentId) => {
    setProgrammes([]);
    setCourses([]);
    setSemesters([]);
    setSelection((prev) => ({
      ...prev,
      departmentId,
      programmeId: '',
      courseId: '',
      currentSemester: '1',
    }));
  };

  const setProgrammeId = (programmeId) => {
    setCourses([]);
    setSemesters([]);
    setSelection((prev) => ({
      ...prev,
      programmeId,
      courseId: '',
      currentSemester: '1',
    }));
  };

  const setCourseId = (courseId) => {
    setSelection((prev) => ({ ...prev, courseId }));
  };

  const setCurrentSemester = (currentSemester) => {
    setSelection((prev) => ({ ...prev, currentSemester: String(currentSemester) }));
  };

  return {
    colleges,
    departments,
    programmes,
    courses,
    semesters,
    selection,
    hydrate,
    setCollegeId,
    setDepartmentId,
    setProgrammeId,
    setCourseId,
    setCurrentSemester,
  };
}

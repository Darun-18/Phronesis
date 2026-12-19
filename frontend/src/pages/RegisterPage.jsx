
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, UserPlus } from 'lucide-react';
import PublicLayout from '../layouts/PublicLayout';
import { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAcademicCascade } from '../hooks/useAcademicCascade';

export default function RegisterPage() {
  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const {
    colleges,
    departments,
    programmes,
    courses,
    semesters,
    selection,
    setCollegeId,
    setDepartmentId,
    setProgrammeId,
    setCourseId,
    setCurrentSemester,
  } = useAcademicCascade();

  const [customCollege, setCustomCollege] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    collegeName: '',
  });

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleToggleCustomCollege = () => {
    setCustomCollege((previous) => {
      const next = !previous;

      if (next) {
        setCollegeId('');
      } else {
        updateForm('collegeName', '');
      }

      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    if (form.password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (customCollege && !form.collegeName.trim()) {
      setError('Please enter your institution name.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        currentSemester: Number(selection.currentSemester || 1),

        ...(customCollege
          ? { collegeName: form.collegeName.trim() }
          : {
              collegeId: selection.collegeId
                ? Number(selection.collegeId)
                : undefined,
              departmentId: selection.departmentId
                ? Number(selection.departmentId)
                : undefined,
              programmeId: selection.programmeId
                ? Number(selection.programmeId)
                : undefined,
              courseId: selection.courseId
                ? Number(selection.courseId)
                : undefined,
            }),
      };

      await register(payload);

      addToast(
        'Registration successful! Please verify your email before logging in.'
      );

      navigate('/login');
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none';

  const selectClass =
    'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-navy-50 p-2.5">
              <BookOpen className="h-6 w-6 text-navy-800" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-950">Phronesis</p>
              <p className="text-xs text-slate-500">Knowledge with Purpose.</p>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-navy-950">
            Create Your Student Account
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Join Phronesis to organise your academic resources and learning.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={(e) => updateForm('name', e.target.value)}
                  className={inputClass}
                  placeholder="Your full name"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => updateForm('email', e.target.value)}
                  className={inputClass}
                  placeholder="student@example.com"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  required
                  minLength={8}
                  maxLength={128}
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => updateForm('password', e.target.value)}
                  className={inputClass}
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Confirm Password
                </label>
                <input
                  required
                  minLength={8}
                  maxLength={128}
                  type="password"
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(e) =>
                    updateForm('confirmPassword', e.target.value)
                  }
                  className={inputClass}
                  placeholder="Re-enter password"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  University / College
                </label>

                <button
                  type="button"
                  onClick={handleToggleCustomCollege}
                  className="text-xs font-semibold text-navy-700 hover:underline"
                >
                  {customCollege
                    ? 'Choose from listed institutions'
                    : 'My institution is not listed'}
                </button>
              </div>

              {customCollege ? (
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={form.collegeName}
                  onChange={(e) =>
                    updateForm('collegeName', e.target.value)
                  }
                  placeholder="Enter your institution full name"
                  className={inputClass}
                />
              ) : (
                <select
                  value={selection.collegeId}
                  onChange={(e) => setCollegeId(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select Institution (Optional)</option>
                  {colleges.map((college) => (
                    <option key={college.id} value={college.id}>
                      {college.name} ({college.institutionType || 'COLLEGE'})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!customCollege && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Department
                  </label>
                  <select
                    disabled={!selection.collegeId}
                    value={selection.departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className={selectClass}
                  >
                    <option value="">
                      {selection.collegeId
                        ? 'Select Department'
                        : 'Select institution first'}
                    </option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Academic Programme
                  </label>
                  <select
                    disabled={!selection.departmentId}
                    value={selection.programmeId}
                    onChange={(e) => setProgrammeId(e.target.value)}
                    className={selectClass}
                  >
                    <option value="">
                      {selection.departmentId
                        ? 'Select Programme'
                        : 'Select department first'}
                    </option>
                    {programmes.map((programme) => (
                      <option key={programme.id} value={programme.id}>
                        {programme.name} ({programme.degreeType})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {!customCollege && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Course
                  </label>
                  <select
                    disabled={!selection.programmeId}
                    value={selection.courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className={selectClass}
                  >
                    <option value="">
                      {selection.programmeId
                        ? 'Select Course (Optional)'
                        : 'Select programme first'}
                    </option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name} {course.code ? `(${course.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Current Semester
                </label>

                {semesters.length > 0 && !customCollege ? (
                  <select
                    value={selection.currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    className={selectClass}
                  >
                    {semesters.map((semester) => (
                      <option key={semester.id} value={semester.number}>
                        {semester.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={16}
                    required
                    value={selection.currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    className={inputClass}
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Creating Account...' : 'Create Free Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-navy-800 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}


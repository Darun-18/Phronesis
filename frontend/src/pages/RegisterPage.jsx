
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

  const handleToggleCustomCollege = () => {
    setCustomCollege((prev) => {
      const next = !prev;

      if (next) {
        setCollegeId('');
      } else {
        setForm((f) => ({ ...f, collegeName: '' }));
      }

      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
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

  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

          <h1 className="text-2xl font-bold text-navy-950">
            Create Student Account
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Use any verified email address. Select your college or enter a new institution name.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">

            {/* Name and Email */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Name
                </label>

                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                  placeholder="Aarav Kumar"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Email Address
                </label>

                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                  placeholder="student@gmail.com"
                />
              </div>
            </div>

            {/* Passwords */}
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
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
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
                  value={form.confirmPassword}
                  onChange={(e) =>
                    setForm({ ...form, confirmPassword: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                  placeholder="Re-enter password"
                />
              </div>
            </div>

            {/* College */}
            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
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
                  value={form.collegeName}
                  onChange={(e) =>
                    setForm({ ...form, collegeName: e.target.value })
                  }
                  placeholder="Enter your institution full name"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                />
              ) : (
                <select
                  value={selection.collegeId}
                  onChange={(e) => setCollegeId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                >
                  <option value="">
                    Select Institution (Optional)
                  </option>

                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.institutionType || 'COLLEGE'})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Department and Programme */}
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
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">
                      {selection.collegeId
                        ? 'Select Department'
                        : 'Select institution first'}
                    </option>

                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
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
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">
                      {selection.departmentId
                        ? 'Select Programme'
                        : 'Select department first'}
                    </option>

                    {programmes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.degreeType})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Course and Semester */}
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
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">
                      {selection.programmeId
                        ? 'Select Course (Optional)'
                        : 'Select programme first'}
                    </option>

                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.code ? `(${c.code})` : ''}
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
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.number}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={selection.currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-900 disabled:opacity-50"
            >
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

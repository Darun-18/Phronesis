
import { useEffect, useState } from 'react';
import { UserRound, GraduationCap } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAcademicCascade } from '../hooks/useAcademicCascade';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const {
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
  } = useAcademicCascade();

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    bio: user?.bio || '',
    collegeEmail: user?.membership?.collegeEmail || '',
  });

  useEffect(() => {
    if (!user) return;

    setForm({
      name: user.name || '',
      bio: user.bio || '',
      collegeEmail: user.membership?.collegeEmail || '',
    });

    hydrate({
      collegeId: user.membership?.collegeId,
      departmentId: user.membership?.departmentId,
      programmeId: user.membership?.programmeId,
      courseId: user.membership?.courseId,
      currentSemester: user.membership?.currentSemester || 1,
    });
  }, [user, hydrate]);

  const updateForm = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);

    try {
      await apiClient.patch('/users/profile', {
        name: form.name.trim(),
        bio: form.bio.trim() || null,
        collegeId: selection.collegeId ? Number(selection.collegeId) : null,
        departmentId: selection.departmentId ? Number(selection.departmentId) : null,
        programmeId: selection.programmeId ? Number(selection.programmeId) : null,
        courseId: selection.courseId ? Number(selection.courseId) : null,
        currentSemester: Number(selection.currentSemester || 1),
        collegeEmail: form.collegeEmail.trim() || null,
      });

      await refreshUser();
      addToast('Academic profile updated');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none';

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Account
          </p>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
              <UserRound className="h-6 w-6 text-navy-700" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-navy-950">Academic Profile</h1>
              <p className="text-sm text-slate-600">
                Manage your personal and academic information.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <section>
            <h2 className="mb-4 text-sm font-bold text-slate-900">
              Personal Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => updateForm('name', e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Primary Email
                </label>
                <input
                  disabled
                  value={user?.email || ''}
                  className={`${inputClass} bg-slate-100 text-slate-500`}
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700">
                About Me
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={form.bio}
                onChange={(e) => updateForm('bio', e.target.value)}
                placeholder="Tell others a little about yourself..."
                className={inputClass}
              />
              <p className="mt-1 text-right text-[11px] text-slate-400">
                {form.bio.length}/500
              </p>
            </div>
          </section>

          <div className="border-t border-slate-100" />

          <section>
            <div className="mb-4 flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-navy-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Academic Information
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  University / College
                </label>
                <select
                  value={selection.collegeId}
                  onChange={(e) => setCollegeId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select Institution</option>
                  {colleges.map((college) => (
                    <option key={college.id} value={college.id}>
                      {college.name} ({college.institutionType || 'COLLEGE'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <select
                  disabled={!selection.collegeId}
                  value={selection.departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`}
                >
                  <option value="">Select Department</option>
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
                  className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`}
                >
                  <option value="">Select Programme</option>
                  {programmes.map((programme) => (
                    <option key={programme.id} value={programme.id}>
                      {programme.name} ({programme.degreeType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Course
                </label>
                <select
                  disabled={!selection.programmeId}
                  value={selection.courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`}
                >
                  <option value="">Select Course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Current Semester
                </label>
                {semesters.length > 0 ? (
                  <select
                    value={selection.currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    className={inputClass}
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
                    value={selection.currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    className={inputClass}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  College Affiliation Email
                </label>
                <input
                  type="email"
                  value={form.collegeEmail}
                  onChange={(e) => updateForm('collegeEmail', e.target.value)}
                  placeholder="student@college.edu"
                  className={inputClass}
                />
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Academic details help Phronesis organise resources according to your institution and syllabus.
            </p>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:opacity-50 sm:w-auto"
          >
            {saving ? 'Saving Profile...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

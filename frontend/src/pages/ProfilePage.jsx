import { useEffect, useState } from 'react';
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

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch('/users/profile', {
        name: form.name,
        bio: form.bio || null,
        collegeId: selection.collegeId ? Number(selection.collegeId) : null,
        departmentId: selection.departmentId ? Number(selection.departmentId) : null,
        programmeId: selection.programmeId ? Number(selection.programmeId) : null,
        courseId: selection.courseId ? Number(selection.courseId) : null,
        currentSemester: Number(selection.currentSemester || 1),
        collegeEmail: form.collegeEmail || null,
      });
      await refreshUser();
      addToast('Academic profile updated');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Academic Profile</h1>
          <p className="text-sm text-slate-600">
            Keep your institution, department, programme, course, and semester accurate for
            syllabus-matched resources.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Primary Email</label>
              <input
                disabled
                value={user?.email || ''}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Bio</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                University / College
              </label>
              <select
                value={selection.collegeId}
                onChange={(e) => setCollegeId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Institution</option>
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.institutionType || 'COLLEGE'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Department</label>
              <select
                disabled={!selection.collegeId}
                value={selection.departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">
                  {selection.collegeId ? 'Select Department' : 'Select institution first'}
                </option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Academic Programme
              </label>
              <select
                disabled={!selection.departmentId}
                value={selection.programmeId}
                onChange={(e) => setProgrammeId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">
                  {selection.departmentId ? 'Select Programme' : 'Select department first'}
                </option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.degreeType})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Course</label>
              <select
                disabled={!selection.programmeId}
                value={selection.courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">
                  {selection.programmeId ? 'Select Course' : 'Select programme first'}
                </option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Optional College Affiliation Email (for campus verification)
            </label>
            <input
              type="email"
              value={form.collegeEmail}
              onChange={(e) => setForm({ ...form, collegeEmail: e.target.value })}
              placeholder="student@college.edu"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900"
          >
            Save Profile
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

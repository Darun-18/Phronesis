import { useEffect, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [colleges, setColleges] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [form, setForm] = useState({
    name: user?.name || '',
    bio: user?.bio || '',
    collegeId: user?.membership?.collegeId ? String(user.membership.collegeId) : '',
    departmentId: user?.membership?.departmentId ? String(user.membership.departmentId) : '',
    programmeId: user?.membership?.programmeId ? String(user.membership.programmeId) : '',
    currentSemester: user?.membership?.currentSemester || 1,
    collegeEmail: user?.membership?.collegeEmail || '',
  });

  useEffect(() => {
    apiClient.get('/colleges').then((r) => setColleges(r.data.data.colleges || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.collegeId) return;
    apiClient
      .get(`/departments?collegeId=${form.collegeId}`)
      .then((r) => setDepartments(r.data.data.departments || []))
      .catch(() => {});
    apiClient
      .get(`/programmes?collegeId=${form.collegeId}`)
      .then((r) => setProgrammes(r.data.data.programmes || []))
      .catch(() => {});
  }, [form.collegeId]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch('/users/profile', {
        name: form.name,
        bio: form.bio || null,
        collegeId: form.collegeId ? Number(form.collegeId) : null,
        departmentId: form.departmentId ? Number(form.departmentId) : null,
        programmeId: form.programmeId ? Number(form.programmeId) : null,
        currentSemester: Number(form.currentSemester),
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
            Keep your college, department, programme, and semester accurate for syllabus-matched
            resources.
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
              <label className="block text-xs font-semibold text-slate-700">College</label>
              <select
                value={form.collegeId}
                onChange={(e) => setForm({ ...form, collegeId: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select College</option>
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Course / Programme
              </label>
              <select
                value={form.programmeId}
                onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Programme</option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Current Semester
              </label>
              <select
                value={form.currentSemester}
                onChange={(e) => setForm({ ...form, currentSemester: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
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

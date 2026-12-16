import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Search, XCircle } from 'lucide-react';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

const TABS = [
  { key: 'colleges', label: 'Institutions', endpoint: '/admin/colleges', dataKey: 'colleges' },
  { key: 'departments', label: 'Departments', endpoint: '/admin/departments', dataKey: 'departments' },
  { key: 'programmes', label: 'Programmes', endpoint: '/admin/programmes', dataKey: 'programmes' },
  { key: 'courses', label: 'Courses', endpoint: '/admin/courses', dataKey: 'courses' },
  { key: 'semesters', label: 'Semesters', endpoint: '/admin/semesters', dataKey: 'semesters' },
  {
    key: 'syllabus',
    label: 'Syllabus Versions',
    endpoint: '/admin/syllabus-versions',
    dataKey: 'syllabusVersions',
  },
  { key: 'subjects', label: 'Subjects', endpoint: '/admin/subjects', dataKey: 'subjects' },
  { key: 'units', label: 'Subject Units', endpoint: '/admin/units', dataKey: 'units' },
];

const INITIAL_FORMS = {
  colleges: {
    name: '',
    shortCode: '',
    institutionType: 'COLLEGE',
    parentUniversityId: '',
    location: '',
    website: '',
    verificationStatus: 'VERIFIED',
  },
  departments: { collegeId: '', name: '', code: '' },
  programmes: {
    collegeId: '',
    departmentId: '',
    name: '',
    degreeType: '',
    durationYears: 4,
    autoCreateSemesters: true,
  },
  courses: { collegeId: '', departmentId: '', programmeId: '', name: '', code: '' },
  semesters: { collegeId: '', programmeId: '', number: 1, label: 'Semester 1' },
  syllabus: { collegeId: '', programmeId: '', effectiveYear: 2024, title: '' },
  subjects: { collegeId: '', courseId: '', semesterId: '', syllabusVersionId: '', name: '', code: '' },
  units: { subjectId: '', unitNumber: 1, title: '', description: '' },
};

export default function AcademicManagementPanel({ isSuperAdmin, onMutated }) {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('colleges');

  // Shared lookup lists loaded from real backend APIs
  const [lookups, setLookups] = useState({
    colleges: [],
    departments: [],
    programmes: [],
    courses: [],
    semesters: [],
    syllabusVersions: [],
    subjects: [],
  });

  // Table state
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(false);

  // Filters & search
  const [filters, setFilters] = useState({
    q: '',
    isActive: '',
    institutionType: '',
    collegeId: '',
    departmentId: '',
    programmeId: '',
    courseId: '',
    semesterId: '',
    subjectId: '',
    page: 1,
  });

  // Form + edit mode
  const [form, setForm] = useState(INITIAL_FORMS.colleges);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const tabMeta = TABS.find((t) => t.key === activeTab);

  const loadLookups = useCallback(async () => {
    try {
      const [colRes, deptRes, progRes, courseRes, semRes, sylRes, subRes] = await Promise.all([
        apiClient.get('/admin/colleges?limit=100'),
        apiClient.get('/admin/departments?limit=100'),
        apiClient.get('/admin/programmes?limit=100'),
        apiClient.get('/admin/courses?limit=100'),
        apiClient.get('/admin/semesters?limit=100'),
        apiClient.get('/admin/syllabus-versions?limit=100'),
        apiClient.get('/admin/subjects?limit=100'),
      ]);
      setLookups({
        colleges: colRes.data.data.colleges || [],
        departments: deptRes.data.data.departments || [],
        programmes: progRes.data.data.programmes || [],
        courses: courseRes.data.data.courses || [],
        semesters: semRes.data.data.semesters || [],
        syllabusVersions: sylRes.data.data.syllabusVersions || [],
        subjects: subRes.data.data.subjects || [],
      });
    } catch {
      // Errors surfaced when interacting with individual sections
    }
  }, []);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  const loadItems = useCallback(async () => {
    if (!tabMeta) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', '10');
      params.set('page', String(filters.page));
      if (filters.q) params.set('q', filters.q);
      if (filters.isActive !== '') params.set('isActive', filters.isActive);
      if (activeTab === 'colleges' && filters.institutionType) {
        params.set('institutionType', filters.institutionType);
      }
      if (filters.collegeId) params.set('collegeId', filters.collegeId);
      if (filters.departmentId && ['programmes', 'courses'].includes(activeTab)) {
        params.set('departmentId', filters.departmentId);
      }
      if (filters.programmeId && ['courses', 'semesters', 'syllabus'].includes(activeTab)) {
        params.set('programmeId', filters.programmeId);
      }
      if (filters.courseId && activeTab === 'subjects') {
        params.set('courseId', filters.courseId);
      }
      if (filters.semesterId && activeTab === 'subjects') {
        params.set('semesterId', filters.semesterId);
      }
      if (filters.subjectId && activeTab === 'units') {
        params.set('subjectId', filters.subjectId);
      }

      const res = await apiClient.get(`${tabMeta.endpoint}?${params.toString()}`);
      setItems(res.data.data[tabMeta.dataKey] || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to load academic records'), 'error');
    } finally {
      setLoading(false);
    }
  }, [tabMeta, activeTab, filters, addToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const switchTab = (key) => {
    setActiveTab(key);
    setEditingId(null);
    setForm(INITIAL_FORMS[key]);
    setFilters({
      q: '',
      isActive: '',
      institutionType: '',
      collegeId: '',
      departmentId: '',
      programmeId: '',
      courseId: '',
      semesterId: '',
      subjectId: '',
      page: 1,
    });
  };

  const buildPayload = () => {
    switch (activeTab) {
      case 'colleges':
        return {
          name: form.name,
          shortCode: form.shortCode || null,
          institutionType: form.institutionType,
          parentUniversityId: form.parentUniversityId ? Number(form.parentUniversityId) : null,
          location: form.location || null,
          website: form.website || null,
          verificationStatus: form.verificationStatus,
        };
      case 'departments':
        return {
          collegeId: Number(form.collegeId),
          name: form.name,
          code: form.code || null,
        };
      case 'programmes':
        return {
          collegeId: Number(form.collegeId),
          departmentId: Number(form.departmentId),
          name: form.name,
          degreeType: form.degreeType,
          durationYears: Number(form.durationYears),
          ...(editingId ? {} : { autoCreateSemesters: Boolean(form.autoCreateSemesters) }),
        };
      case 'courses':
        return {
          departmentId: Number(form.departmentId),
          programmeId: Number(form.programmeId),
          name: form.name,
          code: form.code || null,
        };
      case 'semesters':
        return {
          programmeId: Number(form.programmeId),
          number: Number(form.number),
          label: form.label,
        };
      case 'syllabus':
        return {
          collegeId: Number(form.collegeId),
          programmeId: Number(form.programmeId),
          effectiveYear: Number(form.effectiveYear),
          title: form.title,
        };
      case 'subjects':
        return {
          courseId: Number(form.courseId),
          semesterId: Number(form.semesterId),
          syllabusVersionId: form.syllabusVersionId ? Number(form.syllabusVersionId) : null,
          name: form.name,
          code: form.code || null,
        };
      case 'units':
        return {
          subjectId: Number(form.subjectId),
          unitNumber: Number(form.unitNumber),
          title: form.title,
          description: form.description || null,
        };
      default:
        return {};
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = buildPayload();
      if (editingId) {
        await apiClient.patch(`${tabMeta.endpoint}/${editingId}`, payload);
        addToast('Record updated');
      } else {
        await apiClient.post(tabMeta.endpoint, payload);
        addToast('Record created');
      }
      setEditingId(null);
      setForm(INITIAL_FORMS[activeTab]);
      await Promise.all([loadItems(), loadLookups()]);
      onMutated?.();
    } catch (err) {
      addToast(getErrorMessage(err, 'Save failed'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await apiClient.patch(`${tabMeta.endpoint}/${item.id}/status`, {
        isActive: !item.isActive,
      });
      addToast(`${item.isActive ? 'Deactivated' : 'Activated'} successfully`);
      await Promise.all([loadItems(), loadLookups()]);
      onMutated?.();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    switch (activeTab) {
      case 'colleges':
        setForm({
          name: item.name || '',
          shortCode: item.shortCode || '',
          institutionType: item.institutionType || 'COLLEGE',
          parentUniversityId: item.parentUniversityId ? String(item.parentUniversityId) : '',
          location: item.location || '',
          website: item.website || '',
          verificationStatus: item.verificationStatus || 'VERIFIED',
        });
        break;
      case 'departments':
        setForm({
          collegeId: String(item.collegeId || ''),
          name: item.name || '',
          code: item.code || '',
        });
        break;
      case 'programmes':
        setForm({
          collegeId: String(item.collegeId || ''),
          departmentId: String(item.departmentId || ''),
          name: item.name || '',
          degreeType: item.degreeType || '',
          durationYears: item.durationYears || 4,
          autoCreateSemesters: false,
        });
        break;
      case 'courses':
        setForm({
          collegeId: String(item.programme?.collegeId || ''),
          departmentId: String(item.departmentId || ''),
          programmeId: String(item.programmeId || ''),
          name: item.name || '',
          code: item.code || '',
        });
        break;
      case 'semesters':
        setForm({
          collegeId: String(item.programme?.college?.id || ''),
          programmeId: String(item.programmeId || ''),
          number: item.number || 1,
          label: item.label || '',
        });
        break;
      case 'syllabus':
        setForm({
          collegeId: String(item.collegeId || ''),
          programmeId: String(item.programmeId || ''),
          effectiveYear: item.effectiveYear || 2024,
          title: item.title || '',
        });
        break;
      case 'subjects': {
        const course = lookups.courses.find((c) => c.id === item.courseId);
        setForm({
          collegeId: String(course?.programme?.collegeId || ''),
          courseId: String(item.courseId || ''),
          semesterId: String(item.semesterId || ''),
          syllabusVersionId: item.syllabusVersionId ? String(item.syllabusVersionId) : '',
          name: item.name || '',
          code: item.code || '',
        });
        break;
      }
      case 'units':
        setForm({
          subjectId: String(item.subjectId || ''),
          unitNumber: item.unitNumber || 1,
          title: item.title || '',
          description: item.description || '',
        });
        break;
      default:
        break;
    }
  };

  // Dependent options for forms (parent changes clear invalid children)
  const formDepartments = form.collegeId
    ? lookups.departments.filter((d) => String(d.collegeId) === String(form.collegeId))
    : lookups.departments;
  const formProgrammes = lookups.programmes.filter((p) => {
    if (form.collegeId && String(p.collegeId) !== String(form.collegeId)) return false;
    if (form.departmentId && String(p.departmentId) !== String(form.departmentId)) return false;
    return true;
  });
  const selectedCourseObj = lookups.courses.find((c) => String(c.id) === String(form.courseId));
  const formSemesters = selectedCourseObj
    ? lookups.semesters.filter((s) => s.programmeId === selectedCourseObj.programmeId)
    : lookups.semesters;
  const formSyllabi = selectedCourseObj
    ? lookups.syllabusVersions.filter((sv) => sv.programmeId === selectedCourseObj.programmeId)
    : lookups.syllabusVersions;

  const universities = lookups.colleges.filter((c) => c.institutionType === 'UNIVERSITY');
  const canMutateActiveTab = activeTab === 'colleges' ? isSuperAdmin : true;

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-navy-950">
            University &amp; Academic Structure Management
          </h2>
          <p className="text-xs text-slate-600">
            Create, edit, search, filter, and activate or deactivate institutions and syllabus
            hierarchies.
          </p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => switchTab(t.key)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === t.key
                ? 'bg-navy-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Create / Edit Form */}
      {canMutateActiveTab ? (
        <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase text-navy-800">
              {editingId ? `Editing ${tabMeta.label} #${editingId}` : `Add ${tabMeta.label}`}
            </p>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(INITIAL_FORMS[activeTab]);
                }}
                className="text-xs font-semibold text-slate-600 hover:underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          {activeTab === 'colleges' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="University or College Full Name *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                value={form.shortCode}
                onChange={(e) => setForm({ ...form, shortCode: e.target.value })}
                placeholder="Short Code (e.g., AU, NIT)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <select
                value={form.institutionType}
                onChange={(e) => setForm({ ...form, institutionType: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="UNIVERSITY">UNIVERSITY</option>
                <option value="COLLEGE">COLLEGE</option>
                <option value="INSTITUTE">INSTITUTE</option>
              </select>
              <select
                value={form.parentUniversityId}
                onChange={(e) => setForm({ ...form, parentUniversityId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">No Parent University (Independent)</option>
                {universities
                  .filter((u) => u.id !== editingId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      Affiliated to: {u.name}
                    </option>
                  ))}
              </select>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="City / Location"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://institution.edu"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <select
                value={form.verificationStatus}
                onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="VERIFIED">VERIFIED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
          )}

          {activeTab === 'departments' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                required
                value={form.collegeId}
                onChange={(e) => setForm({ ...form, collegeId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Institution *</option>
                {lookups.colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Department Name *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Code (e.g., CSE)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          {activeTab === 'programmes' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                required
                value={form.collegeId}
                onChange={(e) =>
                  setForm({ ...form, collegeId: e.target.value, departmentId: '' })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Institution *</option>
                {lookups.colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Department *</option>
                {formDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Programme Name (e.g., B.E. CSE) *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                required
                value={form.degreeType}
                onChange={(e) => setForm({ ...form, degreeType: e.target.value })}
                placeholder="Degree Type (e.g., B.E., B.Tech, M.Sc) *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                min={1}
                max={10}
                value={form.durationYears}
                onChange={(e) => setForm({ ...form, durationYears: e.target.value })}
                placeholder="Duration (years)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              {!editingId && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.autoCreateSemesters}
                    onChange={(e) => setForm({ ...form, autoCreateSemesters: e.target.checked })}
                  />
                  Auto-create semesters (1..{Number(form.durationYears || 4) * 2})
                </label>
              )}
            </div>
          )}

          {activeTab === 'courses' && (
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                value={form.collegeId}
                onChange={(e) =>
                  setForm({ ...form, collegeId: e.target.value, departmentId: '', programmeId: '' })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Filter by Institution</option>
                {lookups.colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={form.departmentId}
                onChange={(e) =>
                  setForm({ ...form, departmentId: e.target.value, programmeId: '' })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Department *</option>
                {formDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={form.programmeId}
                onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Programme *</option>
                {formProgrammes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Course Name *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Course Code"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          {activeTab === 'semesters' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                required
                value={form.programmeId}
                onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Programme *</option>
                {lookups.programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.college?.shortCode || p.college?.name})
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                min={1}
                max={16}
                value={form.number}
                onChange={(e) =>
                  setForm({
                    ...form,
                    number: e.target.value,
                    label: editingId ? form.label : `Semester ${e.target.value}`,
                  })
                }
                placeholder="Semester Number *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                required
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="Label (e.g., Semester 1) *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          {activeTab === 'syllabus' && (
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                required
                value={form.collegeId}
                onChange={(e) =>
                  setForm({ ...form, collegeId: e.target.value, programmeId: '' })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Institution *</option>
                {lookups.colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={form.programmeId}
                onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Programme *</option>
                {formProgrammes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                min={1990}
                max={2100}
                value={form.effectiveYear}
                onChange={(e) => setForm({ ...form, effectiveYear: e.target.value })}
                placeholder="Effective Year *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Syllabus Title (e.g., Regulation 2024) *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          {activeTab === 'subjects' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                required
                value={form.courseId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    courseId: e.target.value,
                    semesterId: '',
                    syllabusVersionId: '',
                  })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Course *</option>
                {lookups.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.programme?.college?.shortCode || c.programme?.name})
                  </option>
                ))}
              </select>
              <select
                required
                value={form.semesterId}
                onChange={(e) => setForm({ ...form, semesterId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Semester *</option>
                {formSemesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                value={form.syllabusVersionId}
                onChange={(e) => setForm({ ...form, syllabusVersionId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Syllabus Version (Optional)</option>
                {formSyllabi.map((sv) => (
                  <option key={sv.id} value={sv.id}>
                    {sv.title} ({sv.effectiveYear})
                  </option>
                ))}
              </select>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Subject Name *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Subject Code (e.g., CS3451)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          {activeTab === 'units' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                required
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Subject *</option>
                {lookups.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code || s.course?.name})
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                min={1}
                max={50}
                value={form.unitNumber}
                onChange={(e) => setForm({ ...form, unitNumber: e.target.value })}
                placeholder="Unit Number *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Unit Title *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional Description"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:col-span-3"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? 'Saving...' : editingId ? 'Save Changes' : `Create ${tabMeta.label}`}
          </button>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          Institution creation and global activation are restricted to Super Administrators. You can
          manage Departments, Programmes, Courses, Semesters, Syllabus Versions, Subjects, and Units
          within your assigned institution.
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
            placeholder={`Search ${tabMeta.label.toLowerCase()}...`}
            className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs"
          />
        </div>

        <select
          value={filters.isActive}
          onChange={(e) => setFilters({ ...filters, isActive: e.target.value, page: 1 })}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>

        {activeTab === 'colleges' ? (
          <select
            value={filters.institutionType}
            onChange={(e) => setFilters({ ...filters, institutionType: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Institution Types</option>
            <option value="UNIVERSITY">University</option>
            <option value="COLLEGE">College</option>
            <option value="INSTITUTE">Institute</option>
          </select>
        ) : (
          <select
            value={filters.collegeId}
            onChange={(e) =>
              setFilters({
                ...filters,
                collegeId: e.target.value,
                departmentId: '',
                programmeId: '',
                page: 1,
              })
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Institutions</option>
            {lookups.colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        {activeTab === 'subjects' && (
          <select
            value={filters.courseId}
            onChange={(e) => setFilters({ ...filters, courseId: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Courses</option>
            {lookups.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        {activeTab === 'units' && (
          <select
            value={filters.subjectId}
            onChange={(e) => setFilters({ ...filters, subjectId: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Subjects</option>
            {lookups.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
            No matching records found.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Name / Title</th>
                <th className="py-2 pr-3">Context</th>
                <th className="py-2 pr-3">Status</th>
                {canMutateActiveTab && <th className="py-2 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">
                    {activeTab === 'units'
                      ? `Unit ${item.unitNumber}: ${item.title}`
                      : activeTab === 'semesters'
                        ? `${item.label} (#${item.number})`
                        : activeTab === 'syllabus'
                          ? `${item.title} (${item.effectiveYear})`
                          : item.name}
                    {item.shortCode || item.code ? (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                        {item.shortCode || item.code}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {activeTab === 'colleges' &&
                      `${item.institutionType || 'COLLEGE'}${item.location ? ` • ${item.location}` : ''}${item.parentUniversity ? ` • Parent: ${item.parentUniversity.name}` : ''}`}
                    {activeTab === 'departments' && item.college?.name}
                    {activeTab === 'programmes' &&
                      `${item.college?.name || ''} • ${item.department?.name || ''} • ${item.degreeType} (${item.durationYears}y)`}
                    {activeTab === 'courses' &&
                      `${item.programme?.college?.name || ''} • ${item.programme?.name || ''}`}
                    {activeTab === 'semesters' &&
                      `${item.programme?.college?.name || ''} • ${item.programme?.name || ''}`}
                    {activeTab === 'syllabus' &&
                      `${item.college?.name || ''} • ${item.programme?.name || ''}`}
                    {activeTab === 'subjects' &&
                      `${item.course?.programme?.college?.name || ''} • ${item.course?.name || ''} • ${item.semester?.label || ''}`}
                    {activeTab === 'units' &&
                      `${item.subject?.course?.programme?.college?.name || ''} • ${item.subject?.name || ''}`}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {item.isActive ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" /> Inactive
                        </>
                      )}
                    </span>
                  </td>
                  {canMutateActiveTab && (
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            item.isActive
                              ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          {item.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

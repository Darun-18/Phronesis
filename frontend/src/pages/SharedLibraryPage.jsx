import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookmarkPlus, Search } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import ResourceCard from '../components/ResourceCard';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function SharedLibraryPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [colleges, setColleges] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    collegeId: '',
    subjectId: '',
    semesterNumber: '',
    fileType: '',
    sort: 'recent',
    page: 1,
  });

  useEffect(() => {
    apiClient.get('/colleges').then((r) => setColleges(r.data.data.colleges || [])).catch(() => {});
    apiClient.get('/subjects').then((r) => setSubjects(r.data.data.subjects || [])).catch(() => {});
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.set(k, String(v));
      });
      const res = await apiClient.get(`/resources/shared?${params.toString()}`);
      setItems(res.data.data.items || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to load shared library'), 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, addToast]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleSaveToNotebook = async (resourceId) => {
    try {
      await apiClient.post(`/resources/${resourceId}/save`, {});
      addToast('Saved reference to My Notebook');
      loadLibrary();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Shared Academic Library</h1>
          <p className="text-sm text-slate-600">
            Discover notes published across colleges while preserving academic affiliation and
            syllabus context.
          </p>
        </div>

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
              placeholder="Search titles, subjects, tags..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            value={filters.collegeId}
            onChange={(e) => setFilters({ ...filters, collegeId: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filters.subjectId}
            onChange={(e) => setFilters({ ...filters, subjectId: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.course?.programme?.college?.shortCode || s.code})
              </option>
            ))}
          </select>

          <select
            value={filters.fileType}
            onChange={(e) => setFilters({ ...filters, fileType: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Formats</option>
            {['PDF', 'PPT', 'PPTX', 'DOC', 'DOCX', 'JPG', 'PNG', 'TXT'].map((ft) => (
              <option key={ft} value={ft}>
                {ft}
              </option>
            ))}
          </select>

          <select
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="recent">Recent Uploads</option>
            <option value="popular">Most Popular</option>
          </select>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No shared resources match these filters yet.
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((res) => (
                <ResourceCard
                  key={res.id}
                  resource={res}
                  actions={
                    <button
                      type="button"
                      onClick={() => handleSaveToNotebook(res.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-navy-900"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Save
                    </button>
                  }
                />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-slate-600">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} results)
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

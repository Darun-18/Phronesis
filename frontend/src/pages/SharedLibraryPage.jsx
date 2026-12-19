
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookmarkPlus, Search, Library, SlidersHorizontal } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import ResourceCard from '../components/ResourceCard';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function SharedLibraryPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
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

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key !== 'page' ? { page: 1 } : {}),
    }));
  };

  useEffect(() => {
    apiClient
      .get('/colleges')
      .then((res) => setColleges(res.data.data.colleges || []))
      .catch(() => {});

    apiClient
      .get('/subjects')
      .then((res) => setSubjects(res.data.data.subjects || []))
      .catch(() => {});
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams();

      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && value !== null && value !== undefined) {
          params.set(key, String(value));
        }
      });

      const res = await apiClient.get(
        `/resources/shared?${params.toString()}`
      );

      setItems(res.data.data.items || []);
      setPagination(
        res.data.data.pagination || {
          page: 1,
          totalPages: 1,
          total: 0,
        }
      );
    } catch (err) {
      addToast(
        getErrorMessage(err, 'Failed to load shared library'),
        'error'
      );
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
      await loadLibrary();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Academic Network
          </p>

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
              <Library className="h-6 w-6 text-navy-700" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-navy-950">
                Shared Academic Library
              </h1>
              <p className="text-sm text-slate-600">
                Discover and save academic resources shared by students.
              </p>
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-navy-700" />
            <h2 className="text-sm font-semibold text-slate-800">
              Find resources
            </h2>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={filters.q}
                onChange={(e) => updateFilter('q', e.target.value)}
                placeholder="Search titles, subjects, tags..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm focus:border-navy-600 focus:outline-none"
              />
            </div>

            <select
              value={filters.collegeId}
              onChange={(e) => updateFilter('collegeId', e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">All Colleges</option>
              {colleges.map((college) => (
                <option key={college.id} value={college.id}>
                  {college.name}
                </option>
              ))}
            </select>

            <select
              value={filters.subjectId}
              onChange={(e) => updateFilter('subjectId', e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">All Subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name} (
                  {subject.course?.programme?.college?.shortCode ||
                    subject.code}
                  )
                </option>
              ))}
            </select>

            <select
              value={filters.semesterNumber}
              onChange={(e) =>
                updateFilter('semesterNumber', e.target.value)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">All Semesters</option>
              {Array.from({ length: 12 }, (_, index) => index + 1).map(
                (semester) => (
                  <option key={semester} value={semester}>
                    Semester {semester}
                  </option>
                )
              )}
            </select>

            <select
              value={filters.fileType}
              onChange={(e) => updateFilter('fileType', e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">All Formats</option>
              {['PDF', 'PPT', 'PPTX', 'DOC', 'DOCX', 'JPG', 'PNG', 'TXT'].map(
                (type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                )
              )}
            </select>

            <select
              value={filters.sort}
              onChange={(e) => updateFilter('sort', e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              <option value="recent">Recent Uploads</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        </section>

        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">
            {loading ? 'Finding resources...' : `${pagination.total} resources found`}
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-48 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Library className="mx-auto mb-3 h-8 w-8 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-800">
              No resources found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((resource) => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  actions={
                    <button
                      type="button"
                      onClick={() => handleSaveToNotebook(resource.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-900"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Save to Notebook
                    </button>
                  }
                />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() =>
                    updateFilter('page', filters.page - 1)
                  }
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium disabled:opacity-40"
                >
                  Previous
                </button>

                <span className="text-xs font-medium text-slate-600">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} results)
                </span>

                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    updateFilter('page', filters.page + 1)
                  }
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium disabled:opacity-40"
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

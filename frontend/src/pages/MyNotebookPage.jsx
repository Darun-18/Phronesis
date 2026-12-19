
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  FolderInput,
  Search,
  Trash2,
  Upload,
  BookOpen,
} from 'lucide-react';

import AppLayout from '../layouts/AppLayout';
import ResourceCard from '../components/ResourceCard';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function MyNotebookPage() {
  const { addToast } = useToast();

  const [owned, setOwned] = useState([]);
  const [saved, setSaved] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    q: '',
    fileType: '',
    folderId: '',
    bookmarkedOnly: false,
  });

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams();

      if (filters.q.trim()) params.set('q', filters.q.trim());
      if (filters.fileType) params.set('fileType', filters.fileType);
      if (filters.folderId) params.set('folderId', filters.folderId);

      if (filters.bookmarkedOnly) {
        params.set('bookmarkedOnly', 'true');
      }

      const [resData, folderData] = await Promise.all([
        apiClient.get(`/resources/mine?${params.toString()}`),
        apiClient.get('/folders'),
      ]);

      setOwned(resData.data.data.owned || []);
      setSaved(resData.data.data.saved || []);
      setFolders(folderData.data.data.folders || []);
    } catch (err) {
      addToast(getErrorMessage(err, 'Failed to load notebook'), 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMoveFolder = async (resourceId, folderId) => {
    try {
      await apiClient.patch(`/resources/${resourceId}`, {
        folderId: folderId ? Number(folderId) : null,
      });

      addToast('Resource moved successfully');
      await loadData();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteOwned = async (resourceId) => {
    const confirmed = window.confirm(
      'Remove this resource? Saved references by other students will lose access.'
    );

    if (!confirmed) return;

    try {
      await apiClient.delete(`/resources/${resourceId}`);

      addToast('Resource removed successfully');
      await loadData();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleUnsave = async (resourceId) => {
    try {
      await apiClient.delete(`/resources/${resourceId}/save`);

      addToast('Saved reference removed');
      await loadData();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Page Heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
              Phronesis Workspace
            </p>

            <h1 className="mt-1 text-2xl font-bold text-navy-950">
              My Notebook
            </h1>

            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Your personal academic space. Organise uploaded documents,
              manage study materials, and access resources saved from the
              shared academic library.
            </p>
          </div>

          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-navy-900"
          >
            <Upload className="h-4 w-4" />
            Upload Note
          </Link>
        </div>

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />

            <input
              type="text"
              value={filters.q}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder="Search title, tags..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          <select
            value={filters.fileType}
            onChange={(e) => updateFilter('fileType', e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-600 focus:outline-none"
          >
            <option value="">All File Types</option>

            {['PDF', 'PPT', 'PPTX', 'DOC', 'DOCX', 'JPG', 'JPEG', 'PNG', 'TXT'].map(
              (ft) => (
                <option key={ft} value={ft}>
                  {ft}
                </option>
              )
            )}
          </select>

          <select
            value={filters.folderId}
            onChange={(e) => updateFilter('folderId', e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-600 focus:outline-none"
          >
            <option value="">All Folders</option>

            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              updateFilter('bookmarkedOnly', !filters.bookmarkedOnly)
            }
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
              filters.bookmarkedOnly
                ? 'border-navy-700 bg-navy-50 text-navy-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Bookmarked Only
          </button>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        ) : (
          <>
            {/* My Uploads */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    My Uploads
                  </h2>
                  <p className="text-xs text-slate-500">
                    Your personally uploaded study materials
                  </p>
                </div>

                <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-800">
                  {owned.length} Documents
                </span>
              </div>

              {owned.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                    <BookOpen className="h-6 w-6" />
                  </div>

                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    No documents found
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Upload your first set of notes, lecture materials or
                    question papers to build your notebook.
                  </p>

                  <Link
                    to="/upload"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-900"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Document
                  </Link>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {owned.map((res) => (
                    <ResourceCard
                      key={res.id}
                      resource={res}
                      actions={
                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label="Move to folder"
                            value={res.folderId || ''}
                            onChange={(e) =>
                              handleMoveFolder(res.id, e.target.value)
                            }
                            className="max-w-[110px] rounded-lg border border-slate-200 px-1.5 py-1 text-[11px]"
                          >
                            <option value="">No Folder</option>

                            {folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => handleDeleteOwned(res.id)}
                            className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                            title="Delete resource"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Saved Resources */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Saved From Shared Library
                  </h2>
                  <p className="text-xs text-slate-500">
                    Academic resources bookmarked for later use
                  </p>
                </div>

                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  {saved.length} Saved
                </span>
              </div>

              {saved.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <Bookmark className="mx-auto h-8 w-8 text-slate-400" />

                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    No saved resources yet
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Discover useful study materials from other students and
                    save them here.
                  </p>

                  <Link
                    to="/library"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-navy-800 hover:bg-navy-50"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Explore Shared Library
                  </Link>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {saved.map((res) => (
                    <ResourceCard
                      key={`saved-${res.id}`}
                      resource={res}
                      actions={
                        <button
                          type="button"
                          onClick={() => handleUnsave(res.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          <FolderInput className="h-3 w-3" />
                          Remove
                        </button>
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}

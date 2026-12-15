import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, FolderInput, Search, Trash2, Upload } from 'lucide-react';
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.q) params.set('q', filters.q);
      if (filters.fileType) params.set('fileType', filters.fileType);
      if (filters.folderId) params.set('folderId', filters.folderId);
      if (filters.bookmarkedOnly) params.set('bookmarkedOnly', 'true');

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
      addToast('Moved resource');
      loadData();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteOwned = async (resourceId) => {
    if (!window.confirm('Remove this resource? Saved references by other students will lose access.'))
      return;
    try {
      await apiClient.delete(`/resources/${resourceId}`);
      addToast('Resource removed');
      loadData();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleUnsave = async (resourceId) => {
    try {
      await apiClient.delete(`/resources/${resourceId}/save`);
      addToast('Removed saved reference');
      loadData();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">My Notebook</h1>
            <p className="text-sm text-slate-600">
              Manage your private uploads and resources saved from the shared academic library.
            </p>
          </div>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900"
          >
            <Upload className="h-4 w-4" />
            Upload Note
          </Link>
        </div>

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search title, tags..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>
          <select
            value={filters.fileType}
            onChange={(e) => setFilters({ ...filters, fileType: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-600 focus:outline-none"
          >
            <option value="">All File Types</option>
            {['PDF', 'PPT', 'PPTX', 'DOC', 'DOCX', 'JPG', 'JPEG', 'PNG', 'TXT'].map((ft) => (
              <option key={ft} value={ft}>
                {ft}
              </option>
            ))}
          </select>
          <select
            value={filters.folderId}
            onChange={(e) => setFilters({ ...filters, folderId: e.target.value })}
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
            onClick={() => setFilters({ ...filters, bookmarkedOnly: !filters.bookmarkedOnly })}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
              filters.bookmarkedOnly
                ? 'border-navy-700 bg-navy-50 text-navy-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Bookmarked Only
          </button>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">
                My Uploads ({owned.length})
              </h2>
              {owned.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  No uploaded documents match your filter.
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
                            onChange={(e) => handleMoveFolder(res.id, e.target.value)}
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

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">
                Saved From Shared Library ({saved.length})
              </h2>
              {saved.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  No saved library references yet. Explore the{' '}
                  <Link to="/library" className="font-semibold text-navy-800 hover:underline">
                    Shared Library
                  </Link>
                  .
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

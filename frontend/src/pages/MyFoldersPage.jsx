
import { useCallback, useEffect, useState } from 'react';
import { Folder, FolderPlus, Pencil, Trash2, X, Check } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function MyFoldersPage() {
  const { addToast } = useToast();

  const [folders, setFolders] = useState([]);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const loadFolders = useCallback(async () => {
    try {
      const res = await apiClient.get('/folders');
      setFolders(res.data.data.folders || []);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  const handleCreate = async (e) => {
    e.preventDefault();

    if (!name.trim()) return;

    setCreating(true);

    try {
      await apiClient.post('/folders', {
        name: name.trim(),
        parentId: parentId ? Number(parentId) : null,
      });

      setName('');
      setParentId('');
      addToast('Folder created successfully');
      await loadFolders();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (id) => {
    if (!editingName.trim()) {
      addToast('Folder name cannot be empty', 'error');
      return;
    }

    try {
      await apiClient.patch(`/folders/${id}`, {
        name: editingName.trim(),
      });

      setEditingId(null);
      setEditingName('');
      addToast('Folder renamed successfully');
      await loadFolders();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this folder and any nested subfolders?')) {
      return;
    }

    try {
      await apiClient.delete(`/folders/${id}`);
      addToast('Folder deleted successfully');
      await loadFolders();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const byParent = (pid) =>
    folders.filter((folder) => (folder.parentId || null) === pid);

  const renderTree = (pid = null, depth = 0) =>
    byParent(pid).map((folder) => (
      <div
        key={folder.id}
        style={{ marginLeft: `${depth * 20}px` }}
        className="mt-3"
      >
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
              <Folder className="h-5 w-5 text-navy-700" />
            </div>

            {editingId === folder.id ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <input
                  autoFocus
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRename(folder.id);
                    if (e.key === 'Escape') cancelRename();
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-600 focus:outline-none"
                  aria-label="New folder name"
                />

                <button
                  type="button"
                  onClick={() => handleRename(folder.id)}
                  className="rounded-lg bg-navy-800 p-2 text-white hover:bg-navy-900"
                  title="Save name"
                >
                  <Check className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={cancelRename}
                  className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                  title="Cancel editing"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {folder.name}
                </p>

                <p className="text-xs text-slate-500">
                  {folder._count?.resources || 0} uploads
                  {' · '}
                  {folder._count?.savedResources || 0} saved
                </p>
              </div>
            )}
          </div>

          {editingId !== folder.id && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingId(folder.id);
                  setEditingName(folder.name);
                }}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-navy-800"
                title="Rename folder"
                aria-label={`Rename ${folder.name}`}
              >
                <Pencil className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => handleDelete(folder.id)}
                className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 hover:text-red-700"
                title="Delete folder"
                aria-label={`Delete ${folder.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {renderTree(folder.id, depth + 1)}
      </div>
    ));

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-7">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Workspace
          </p>

          <h1 className="text-2xl font-bold text-navy-950">
            My Folders
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Organise your academic resources into folders and nested
            subfolders for semesters, subjects, and syllabus units.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50">
              <FolderPlus className="h-5 w-5 text-navy-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Create a folder
              </h2>
              <p className="text-xs text-slate-500">
                Add a new folder or place it inside an existing one.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Folder name"
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />

            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            >
              <option value="">Top-level folder</option>

              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  Inside: {folder.name}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FolderPlus className="h-4 w-4" />
              {creating ? 'Creating...' : 'Create Folder'}
            </button>
          </form>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Your folder structure
              </h2>
              <p className="text-xs text-slate-500">
                {folders.length} {folders.length === 1 ? 'folder' : 'folders'} total
              </p>
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Loading your folders...
            </div>
          ) : folders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                <Folder className="h-6 w-6 text-slate-500" />
              </div>

              <h3 className="text-sm font-semibold text-slate-800">
                No folders yet
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Create your first folder to start organising your study
                materials.
              </p>
            </div>
          ) : (
            renderTree(null, 0)
          )}
        </section>
      </div>
    </AppLayout>
  );
}

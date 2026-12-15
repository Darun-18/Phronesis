import { useCallback, useEffect, useState } from 'react';
import { Folder, FolderPlus, Pencil, Trash2 } from 'lucide-react';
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

  const loadFolders = useCallback(async () => {
    try {
      const res = await apiClient.get('/folders');
      setFolders(res.data.data.folders || []);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await apiClient.post('/folders', {
        name: name.trim(),
        parentId: parentId ? Number(parentId) : null,
      });
      setName('');
      setParentId('');
      addToast('Folder created');
      loadFolders();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleRename = async (id) => {
    if (!editingName.trim()) return;
    try {
      await apiClient.patch(`/folders/${id}`, { name: editingName.trim() });
      setEditingId(null);
      addToast('Folder renamed');
      loadFolders();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this folder and any nested subfolders?')) return;
    try {
      await apiClient.delete(`/folders/${id}`);
      addToast('Folder deleted');
      loadFolders();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const byParent = (pid) => folders.filter((f) => (f.parentId || null) === pid);

  const renderTree = (pid = null, depth = 0) =>
    byParent(pid).map((f) => (
      <div key={f.id} style={{ marginLeft: `${depth * 20}px` }} className="mt-2">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <Folder className="h-4 w-4 text-navy-700" />
            {editingId === f.id ? (
              <div className="flex items-center gap-2">
                <input
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
                />
                <button
                  type="button"
                  onClick={() => handleRename(f.id)}
                  className="rounded-lg bg-navy-800 px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Save
                </button>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-slate-900">{f.name}</p>
                <p className="text-xs text-slate-500">
                  {f._count?.resources || 0} uploads &bull; {f._count?.savedResources || 0} saved
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingId(f.id);
                setEditingName(f.name);
              }}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              title="Rename folder"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleDelete(f.id)}
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
              title="Delete folder"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        {renderTree(f.id, depth + 1)}
      </div>
    ));

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">My Folders</h1>
          <p className="text-sm text-slate-600">
            Create nested folders to mirror your semesters, subjects, and syllabus units.
          </p>
        </div>

        <form
          onSubmit={handleCreate}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3"
        >
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New folder name (e.g., Unit 2 Deadlocks)"
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-navy-600 focus:outline-none"
          />
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-navy-600 focus:outline-none"
          >
            <option value="">Top-level folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                Inside: {f.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900"
          >
            <FolderPlus className="h-4 w-4" />
            Create Folder
          </button>
        </form>

        <div>
          {folders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No folders yet.
            </div>
          ) : (
            renderTree(null, 0)
          )}
        </div>
      </div>
    </AppLayout>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, UploadCloud } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function UploadResourcePage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [folders, setFolders] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    tags: '',
    folderId: '',
    subjectId: '',
    unitId: '',
    allowDownload: true,
    uploaderDeclaredOk: true,
    enableAiIndexing: true,
  });

  useEffect(() => {
    apiClient
      .get('/folders')
      .then((res) => setFolders(res.data.data.folders || []))
      .catch(() => {});
    apiClient
      .get('/subjects')
      .then((res) => setSubjects(res.data.data.subjects || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.subjectId) {
      setUnits([]);
      return;
    }
    apiClient
      .get(`/subjects/${form.subjectId}/units`)
      .then((res) => setUnits(res.data.data.units || []))
      .catch(() => {});
  }, [form.subjectId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      addToast('Please select a document to upload', 'error');
      return;
    }
    setUploading(true);
    setProgress(15);

    try {
      const initRes = await apiClient.post('/resources/upload', {
        title: form.title,
        description: form.description,
        tags: form.tags,
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
        folderId: form.folderId ? Number(form.folderId) : null,
        subjectId: form.subjectId ? Number(form.subjectId) : null,
        unitId: form.unitId ? Number(form.unitId) : null,
        allowDownload: form.allowDownload,
        uploaderDeclaredOk: form.uploaderDeclaredOk,
      });

      const { resourceId, uploadTarget } = initRes.data.data;
      setProgress(45);

      if (uploadTarget.provider === 's3') {
        await fetch(uploadTarget.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
      } else {
        await apiClient.put(uploadTarget.uploadUrl.replace('/api', ''), file, {
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setProgress(45 + Math.round((evt.loaded / evt.total) * 40));
            }
          },
        });
      }

      setProgress(90);
      const completeRes = await apiClient.post(`/resources/${resourceId}/complete`, {
        enableAiIndexing: form.enableAiIndexing,
      });
      setProgress(100);

      if (completeRes.data.data.duplicateNotice) {
        addToast(
          `Uploaded! Note: matches existing library file "${completeRes.data.data.duplicateNotice.title}".`
        );
      } else {
        addToast('Document uploaded privately to your notebook!');
      }
      navigate(`/resources/${resourceId}`);
    } catch (err) {
      addToast(getErrorMessage(err, 'Upload failed'), 'error');
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Upload Academic Resource</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
            <Lock className="h-4 w-4 text-navy-700" />
            All uploaded documents start strictly <strong>PRIVATE</strong>. You decide if and when to
            publish.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Select File (PDF, PPT, PPTX, DOC, DOCX, JPG, PNG, TXT — max 50 MB)
            </label>
            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 transition hover:border-navy-500">
              <UploadCloud className="h-8 w-8 text-navy-700" />
              <span className="mt-2 text-sm font-semibold text-slate-800">
                {file ? file.name : 'Click to choose a file'}
              </span>
              <input
                type="file"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFile(f);
                    if (!form.title) {
                      setForm((prev) => ({
                        ...prev,
                        title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
                      }));
                    }
                  }
                }}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Document Title</label>
            <input
              required
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Unit 2 — Deadlock Prevention & Banker's Algorithm"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Briefly describe syllabus coverage, professor notes, or exam relevance..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Personal Folder</label>
              <select
                value={form.folderId}
                onChange={(e) => setForm({ ...form, folderId: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Root Notebook</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Subject</label>
              <select
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value, unitId: '' })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">General / Unassigned</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.course?.programme?.college?.shortCode || s.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Syllabus Unit</label>
              <select
                value={form.unitId}
                onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Unit</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}: {u.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="deadlock, semester4, pyq"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowDownload}
                onChange={(e) => setForm({ ...form, allowDownload: e.target.checked })}
              />
              Allow downloading when shared
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.enableAiIndexing}
                onChange={(e) => setForm({ ...form, enableAiIndexing: e.target.checked })}
              />
              Queue PDF for AI Study Assistant indexing
            </label>
            <label className="flex items-center gap-2">
              <input
                required
                type="checkbox"
                checked={form.uploaderDeclaredOk}
                onChange={(e) => setForm({ ...form, uploaderDeclaredOk: e.target.checked })}
              />
              I confirm I have the right to store and share this academic material.
            </label>
          </div>

          {uploading && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-navy-800 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
          >
            {uploading ? `Uploading (${progress}%)...` : 'Upload Privately'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

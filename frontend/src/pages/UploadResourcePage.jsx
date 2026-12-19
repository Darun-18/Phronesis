
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, UploadCloud, FileText, X } from 'lucide-react';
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
      .catch(() => setUnits([]));
  }, [form.subjectId]);

  const updateForm = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const maxSize = 50 * 1024 * 1024;

    if (selectedFile.size > maxSize) {
      addToast('File size must not exceed 50 MB', 'error');
      e.target.value = '';
      return;
    }

    setFile(selectedFile);

    if (!form.title) {
      updateForm(
        'title',
        selectedFile.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!file) {
      addToast('Please select a document to upload', 'error');
      return;
    }

    if (!form.uploaderDeclaredOk) {
      addToast('Please confirm that you have the right to upload this material', 'error');
      return;
    }

    setUploading(true);
    setProgress(10);

    try {
      const initRes = await apiClient.post('/resources/upload', {
        title: form.title.trim(),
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

      setProgress(35);

      if (uploadTarget.provider === 's3') {
        const uploadResponse = await fetch(uploadTarget.uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
          },
          body: file,
        });

        if (!uploadResponse.ok) {
          throw new Error('File upload failed. Please try again.');
        }

        setProgress(80);
      } else {
        await apiClient.put(
          uploadTarget.uploadUrl.replace('/api', ''),
          file,
          {
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
            },
            onUploadProgress: (event) => {
              if (event.total) {
                setProgress(
                  35 + Math.round((event.loaded / event.total) * 45)
                );
              }
            },
          }
        );
      }

      setProgress(90);

      const completeRes = await apiClient.post(
        `/resources/${resourceId}/complete`,
        {
          enableAiIndexing: form.enableAiIndexing,
        }
      );

      setProgress(100);

      if (completeRes.data.data.duplicateNotice) {
        addToast(
          `Uploaded! This matches an existing library file: "${completeRes.data.data.duplicateNotice.title}".`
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
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Workspace
          </p>

          <h1 className="text-2xl font-bold text-navy-950">
            Upload Academic Resource
          </h1>

          <p className="mt-2 flex items-start gap-2 text-sm text-slate-600">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
            Your uploaded documents start as <strong>PRIVATE</strong>. You
            decide whether and when to share them.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Select document
            </label>

            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-navy-500 hover:bg-blue-50/40">
              {file ? (
                <FileText className="h-9 w-9 text-navy-700" />
              ) : (
                <UploadCloud className="h-9 w-9 text-navy-700" />
              )}

              <span className="mt-3 text-sm font-semibold text-slate-800">
                {file ? file.name : 'Choose a document to upload'}
              </span>

              <span className="mt-1 text-xs text-slate-500">
                PDF, PPT, PPTX, DOC, DOCX, JPG, PNG or TXT · Maximum 50 MB
              </span>

              <input
                type="file"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png,.txt"
                className="hidden"
                disabled={uploading}
                onChange={handleFileChange}
              />
            </label>

            {file && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setFile(null)}
                  className="ml-2 rounded p-1 hover:bg-slate-200"
                  aria-label="Remove selected file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Document Title
            </label>
            <input
              required
              type="text"
              value={form.title}
              disabled={uploading}
              onChange={(e) => updateForm('title', e.target.value)}
              placeholder="e.g. Unit 2 - Deadlock Prevention"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              disabled={uploading}
              onChange={(e) => updateForm('description', e.target.value)}
              placeholder="Describe the contents of this document..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Personal Folder
              </label>
              <select
                value={form.folderId}
                disabled={uploading}
                onChange={(e) => updateForm('folderId', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">Root Notebook</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Subject
              </label>
              <select
                value={form.subjectId}
                disabled={uploading}
                onChange={(e) => {
                  updateForm('subjectId', e.target.value);
                  updateForm('unitId', '');
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">General / Unassigned</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} (
                    {subject.course?.programme?.college?.shortCode ||
                      subject.code}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Syllabus Unit
              </label>
              <select
                value={form.unitId}
                disabled={uploading || !form.subjectId}
                onChange={(e) => updateForm('unitId', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:bg-slate-100"
              >
                <option value="">Select Unit</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    Unit {unit.unitNumber}: {unit.title}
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
              disabled={uploading}
              onChange={(e) => updateForm('tags', e.target.value)}
              placeholder="deadlock, semester4, pyq"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={form.allowDownload}
                disabled={uploading}
                onChange={(e) =>
                  updateForm('allowDownload', e.target.checked)
                }
              />
              <span>Allow downloading when this resource is shared.</span>
            </label>

            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={form.enableAiIndexing}
                disabled={uploading}
                onChange={(e) =>
                  updateForm('enableAiIndexing', e.target.checked)
                }
              />
              <span>
                Queue this document for AI Study Assistant indexing.
              </span>
            </label>

            <label className="flex items-start gap-2">
              <input
                required
                type="checkbox"
                checked={form.uploaderDeclaredOk}
                disabled={uploading}
                onChange={(e) =>
                  updateForm('uploaderDeclaredOk', e.target.checked)
                }
              />
              <span>
                I confirm that I have the right to store and share this
                academic material.
              </span>
            </label>
          </div>

          {uploading && (
            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-600">
                <span>Uploading document...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-navy-800 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? `Uploading (${progress}%)...` : 'Upload Privately'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

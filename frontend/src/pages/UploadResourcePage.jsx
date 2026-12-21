
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, UploadCloud, FileText, X } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ACCEPTED_EXTENSIONS = [
  '.pdf',
  '.ppt',
  '.pptx',
  '.doc',
  '.docx',
  '.jpg',
  '.jpeg',
  '.png',
  '.txt',
];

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
    let active = true;

    apiClient
      .get('/folders')
      .then((res) => {
        if (active) {
          setFolders(res.data?.data?.folders || []);
        }
      })
      .catch(() => {
        if (active) setFolders([]);
      });

    apiClient
      .get('/subjects')
      .then((res) => {
        if (active) {
          setSubjects(res.data?.data?.subjects || []);
        }
      })
      .catch(() => {
        if (active) setSubjects([]);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!form.subjectId) {
      setUnits([]);
      return;
    }

    let active = true;

    apiClient
      .get(`/subjects/${form.subjectId}/units`)
      .then((res) => {
        if (active) {
          setUnits(res.data?.data?.units || []);
        }
      })
      .catch(() => {
        if (active) setUnits([]);
      });

    return () => {
      active = false;
    };
  }, [form.subjectId]);

  const updateForm = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    const extension = `.${selectedFile.name.split('.').pop().toLowerCase()}`;

    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      addToast('This file type is not supported.', 'error');
      event.target.value = '';
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      addToast('File size must not exceed 50 MB.', 'error');
      event.target.value = '';
      return;
    }

    if (selectedFile.size === 0) {
      addToast('The selected file is empty.', 'error');
      event.target.value = '';
      return;
    }

    setFile(selectedFile);

    if (!form.title.trim()) {
      updateForm(
        'title',
        selectedFile.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
      );
    }
  };

  const removeFile = () => {
    setFile(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (uploading) return;

    if (!file) {
      addToast('Please select a document to upload.', 'error');
      return;
    }

    if (!form.title.trim()) {
      addToast('Please enter a document title.', 'error');
      return;
    }

    if (!form.uploaderDeclaredOk) {
      addToast(
        'Please confirm that you have the right to upload this material.',
        'error'
      );
      return;
    }

    setUploading(true);
    setProgress(5);

    try {
      // Step 1: Request an upload target from the backend.
      const initRes = await apiClient.post('/resources/upload', {
        title: form.title.trim(),
        description: form.description.trim(),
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

      const { resourceId, uploadTarget } = initRes.data?.data || {};

      if (!resourceId || !uploadTarget?.uploadUrl) {
        throw new Error('The server did not return a valid upload target.');
      }

      setProgress(20);

      // Step 2: Upload the file.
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

        setProgress(75);
      } else {
        // Local and Supabase uploads are handled by the Express backend.
        const uploadUrl = uploadTarget.uploadUrl.startsWith('/api')
          ? uploadTarget.uploadUrl.substring(4)
          : uploadTarget.uploadUrl;

        await apiClient.put(uploadUrl, file, {
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
          },
          onUploadProgress: (event) => {
            if (event.total) {
              const percentage = Math.round(
                (event.loaded / event.total) * 100
              );

              setProgress(20 + Math.round(percentage * 0.55));
            }
          },
        });
      }

      setProgress(85);

      // Step 3: Complete the upload and optionally queue AI indexing.
      const completeRes = await apiClient.post(
        `/resources/${resourceId}/complete`,
        {
          enableAiIndexing: form.enableAiIndexing,
        }
      );

      setProgress(100);

      const duplicateNotice =
        completeRes.data?.data?.duplicateNotice;

      if (duplicateNotice) {
        addToast(
          `Uploaded! This matches an existing library file: "${duplicateNotice.title}".`
        );
      } else {
        addToast('Document uploaded successfully to your private notebook!');
      }

      navigate(`/resources/${resourceId}`);
    } catch (error) {
      addToast(getErrorMessage(error, 'Upload failed.'), 'error');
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
          {/* File selection */}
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
                accept={ACCEPTED_EXTENSIONS.join(',')}
                className="hidden"
                disabled={uploading}
                onChange={handleFileChange}
              />
            </label>

            {file && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <span className="truncate">
                  {file.name} (
                  {(file.size / (1024 * 1024)).toFixed(2)} MB)
                </span>

                <button
                  type="button"
                  disabled={uploading}
                  onClick={removeFile}
                  className="ml-2 rounded p-1 hover:bg-slate-200"
                  aria-label="Remove selected file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Document Title
            </label>

            <input
              required
              type="text"
              value={form.title}
              disabled={uploading}
              onChange={(event) => updateForm('title', event.target.value)}
              placeholder="e.g. Unit 2 - Deadlock Prevention"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Description
            </label>

            <textarea
              rows={3}
              value={form.description}
              disabled={uploading}
              onChange={(event) =>
                updateForm('description', event.target.value)
              }
              placeholder="Describe the contents of this document..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
            />
          </div>

          {/* Organisation */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Personal Folder
              </label>

              <select
                value={form.folderId}
                disabled={uploading}
                onChange={(event) =>
                  updateForm('folderId', event.target.value)
                }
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
                onChange={(event) => {
                  updateForm('subjectId', event.target.value);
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
                onChange={(event) =>
                  updateForm('unitId', event.target.value)
                }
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

          {/* Tags */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tags (comma separated)
            </label>

            <input
              type="text"
              value={form.tags}
              disabled={uploading}
              onChange={(event) => updateForm('tags', event.target.value)}
              placeholder="deadlock, semester4, pyq"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Options */}
          <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={form.allowDownload}
                disabled={uploading}
                onChange={(event) =>
                  updateForm('allowDownload', event.target.checked)
                }
              />

              <span>
                Allow downloading when this resource is shared.
              </span>
            </label>

            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={form.enableAiIndexing}
                disabled={uploading}
                onChange={(event) =>
                  updateForm('enableAiIndexing', event.target.checked)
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
                onChange={(event) =>
                  updateForm('uploaderDeclaredOk', event.target.checked)
                }
              />

              <span>
                I confirm that I have the right to store and share this
                academic material.
              </span>
            </label>
          </div>

          {/* Progress */}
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

          {/* Submit */}
          <button
            type="submit"
            disabled={uploading}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading
              ? `Uploading (${progress}%)...`
              : 'Upload Privately'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

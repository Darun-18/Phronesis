import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  BookmarkPlus,
  Download,
  Eye,
  Flag,
  Link2,
  MessageSquare,
  Star,
  Upload,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatBytes } from '../components/ResourceCard';

export default function ResourceDetailsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get('shareToken') || '';
  const { user } = useAuth();
  const { addToast } = useToast();

  const [details, setDetails] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentBody, setCommentBody] = useState('');
  const [shareLinkUrl, setShareLinkUrl] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ reason: 'INCORRECT_MATERIAL', details: '' });
  const [versionFile, setVersionFile] = useState(null);
  const [changeNote, setChangeNote] = useState('');
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    try {
      const q = shareToken ? `?shareToken=${encodeURIComponent(shareToken)}` : '';
      const [detRes, comRes] = await Promise.all([
        apiClient.get(`/resources/${id}${q}`),
        apiClient.get(`/resources/${id}/comments`).catch(() => ({ data: { data: { comments: [] } } })),
      ]);
      setDetails(detRes.data.data);
      setComments(comRes.data.data.comments || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load resource'));
    }
  }, [id, shareToken]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const resource = details?.resource;
  const isOwner = Boolean(user && resource && resource.ownerId === user.id);

  const handleVisibilityChange = async (visibility) => {
    try {
      await apiClient.patch(`/resources/${id}/visibility`, {
        visibility,
        uploaderDeclaredOk: true,
      });
      addToast(`Visibility set to ${visibility}`);
      loadDetails();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleSave = async () => {
    try {
      if (details.isSaved) {
        await apiClient.delete(`/resources/${id}/save`);
        addToast('Removed from notebook');
      } else {
        await apiClient.post(`/resources/${id}/save`, { shareToken: shareToken || undefined });
        addToast('Saved reference to My Notebook');
      }
      loadDetails();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleBookmark = async () => {
    try {
      await apiClient.post(`/resources/${id}/bookmark`);
      loadDetails();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateShareLink = async () => {
    try {
      const res = await apiClient.post(`/resources/${id}/share-links`, { expiresInHours: 168 });
      const token = res.data.data.shareLink.token;
      const url = `${window.location.origin}/resources/${id}?shareToken=${token}`;
      setShareLinkUrl(url);
      addToast('Share link created');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleNewVersion = async (e) => {
    e.preventDefault();
    if (!versionFile) return;
    try {
      const initRes = await apiClient.post(`/resources/${id}/versions`, {
        filename: versionFile.name,
        mimeType: versionFile.type || 'application/octet-stream',
        fileSize: versionFile.size,
        changeNote,
      });
      const { versionStorageKey, uploadTarget } = initRes.data.data;
      await apiClient.put(uploadTarget.uploadUrl.replace('/api', ''), versionFile, {
        headers: { 'Content-Type': versionFile.type || 'application/octet-stream' },
      });
      const compRes = await apiClient.post(`/resources/${id}/versions/complete`, {
        versionStorageKey,
        changeNote,
        fileSize: versionFile.size,
      });
      addToast(
        `Version uploaded! Notified ${compRes.data.data.notifiedSubscribers} subscriber(s).`
      );
      setVersionFile(null);
      setChangeNote('');
      loadDetails();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    try {
      await apiClient.post(`/resources/${id}/comments`, { body: commentBody });
      setCommentBody('');
      loadDetails();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleRate = async (rating) => {
    try {
      await apiClient.post(`/resources/${id}/rate`, { rating, helpful: rating >= 3 });
      addToast(`Rated ${rating}/5`);
      loadDetails();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/resources/${id}/report`, reportForm);
      setReportOpen(false);
      addToast('Report submitted for moderation review');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
  const fileUrl = `${apiBase}/resources/${id}/file?download=true${shareToken ? `&shareToken=${encodeURIComponent(shareToken)}` : ''}`;

  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            {error}
          </div>
        ) : !resource ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
        ) : (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-navy-50 px-2 py-0.5 font-mono font-bold text-navy-800">
                      {resource.fileType}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {resource.visibility}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                      v{resource.currentVersion}
                    </span>
                    <span className="text-slate-500">{formatBytes(resource.fileSize)}</span>
                  </div>
                  <h1 className="mt-3 text-2xl font-bold text-navy-950">{resource.title}</h1>
                  {resource.description && (
                    <p className="mt-2 text-sm text-slate-600">{resource.description}</p>
                  )}
                  <p className="mt-3 text-xs text-slate-500">
                    Contributor: <strong>{resource.owner?.name}</strong> &bull;{' '}
                    {resource.college?.name || 'General'} &bull;{' '}
                    {resource.subject?.name || 'General Subject'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/resources/${id}/view${shareToken ? `?shareToken=${encodeURIComponent(shareToken)}` : ''}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-900"
                  >
                    <Eye className="h-4 w-4" />
                    Open Viewer
                  </Link>
                  {(resource.allowDownload || isOwner) && (
                    <a
                      href={fileUrl}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" />
                      Download
                    </a>
                  )}
                  {!isOwner && (
                    <button
                      type="button"
                      onClick={handleSave}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-navy-50 px-3.5 py-2 text-xs font-semibold text-navy-900"
                    >
                      <BookmarkPlus className="h-4 w-4" />
                      {details.isSaved ? 'Saved' : 'Save to Notebook'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleBookmark}
                    className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
                    title="Bookmark"
                  >
                    <Bookmark
                      className={`h-4 w-4 ${details.isBookmarked ? 'fill-navy-700 text-navy-700' : ''}`}
                    />
                  </button>
                  {!isOwner && (
                    <button
                      type="button"
                      onClick={() => setReportOpen((p) => !p)}
                      className="rounded-xl border border-slate-200 p-2 text-red-600 hover:bg-red-50"
                      title="Report resource"
                    >
                      <Flag className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Owner Controls: Visibility, Share Link, New Version */}
              {isOwner && (
                <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">Visibility:</span>
                      {['PRIVATE', 'COLLEGE', 'PUBLIC', 'LINK'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => handleVisibilityChange(v)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            resource.visibility === v
                              ? 'bg-navy-800 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleCreateShareLink}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Generate Share Link
                    </button>
                  </div>

                  {shareLinkUrl && (
                    <div className="rounded-xl bg-navy-50 p-3 text-xs text-navy-900">
                      Share URL: <code className="break-all font-mono">{shareLinkUrl}</code>
                    </div>
                  )}

                  <form
                    onSubmit={handleNewVersion}
                    className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4"
                  >
                    <span className="text-xs font-semibold text-slate-700">
                      Upload Updated Version:
                    </span>
                    <input
                      type="file"
                      onChange={(e) => setVersionFile(e.target.files?.[0] || null)}
                      className="text-xs"
                    />
                    <input
                      type="text"
                      value={changeNote}
                      onChange={(e) => setChangeNote(e.target.value)}
                      placeholder="What changed?"
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!versionFile}
                      className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Publish v{resource.currentVersion + 1}
                    </button>
                  </form>
                </div>
              )}

              {/* Report Modal */}
              {reportOpen && (
                <form
                  onSubmit={handleReport}
                  className="mt-4 space-y-3 rounded-xl border border-red-200 bg-red-50 p-4"
                >
                  <p className="text-xs font-bold text-red-900">Report Resource</p>
                  <select
                    value={reportForm.reason}
                    onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value })}
                    className="w-full rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="INCORRECT_MATERIAL">Incorrect Material</option>
                    <option value="COPYRIGHT_VIOLATION">Copyright Violation</option>
                    <option value="SPAM">Spam</option>
                    <option value="INAPPROPRIATE_CONTENT">Inappropriate Content</option>
                    <option value="MISLEADING_DESCRIPTION">Misleading Description</option>
                  </select>
                  <textarea
                    rows={2}
                    value={reportForm.details}
                    onChange={(e) => setReportForm({ ...reportForm, details: e.target.value })}
                    placeholder="Provide details for moderators..."
                    className="w-full rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Submit Report
                  </button>
                </form>
              )}
            </div>

            {/* Ratings + Version History */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  Community Rating ({details.ratingSummary?.average || 0}/5 from{' '}
                  {details.ratingSummary?.count || 0} ratings)
                </h2>
                <div className="mt-3 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => handleRate(star)}
                      className="rounded-lg border border-slate-200 p-2 text-amber-500 hover:bg-amber-50"
                    >
                      <Star className="h-4 w-4 fill-amber-400" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">Version History</h2>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  {(resource.versions || []).map((v) => (
                    <li key={v.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span>
                        <strong>v{v.versionNumber}</strong> — {v.changeNote || 'Upload'}
                      </span>
                      <span>{formatBytes(v.fileSize)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Comments */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-navy-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Discussion &amp; Feedback ({comments.length})
                </h2>
              </div>

              <form onSubmit={handleComment} className="mt-4 flex gap-3">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Ask a question or leave helpful feedback..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white"
                >
                  Post
                </button>
              </form>

              <div className="mt-5 space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="rounded-xl bg-slate-50 p-3.5 text-sm">
                    <p className="text-xs font-bold text-slate-900">{c.user?.name}</p>
                    <p className="mt-1 text-slate-700">{c.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

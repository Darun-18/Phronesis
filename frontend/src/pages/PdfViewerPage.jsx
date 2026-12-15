import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export default function PdfViewerPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get('shareToken') || '';
  const { addToast } = useToast();

  const canvasRef = useRef(null);
  const [resource, setResource] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchHits, setSearchHits] = useState([]);
  const [pageBookmarks, setPageBookmarks] = useState([]);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReply, setAiReply] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');

  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
  const streamUrl = `${apiBase}/resources/${id}/file${shareToken ? `?shareToken=${encodeURIComponent(shareToken)}` : ''}`;

  const loadBookmarks = useCallback(() => {
    apiClient
      .get(`/resources/${id}/page-bookmarks`)
      .then((res) => setPageBookmarks(res.data.data.pageBookmarks || []))
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    const q = shareToken ? `?shareToken=${encodeURIComponent(shareToken)}` : '';
    apiClient
      .get(`/resources/${id}${q}`)
      .then(async (res) => {
        const resObj = res.data.data.resource;
        setResource(resObj);
        loadBookmarks();
        if (resObj.fileType === 'PDF') {
          const loadingTask = pdfjsLib.getDocument({
            url: streamUrl,
            withCredentials: true,
          });
          const doc = await loadingTask.promise;
          setPdfDoc(doc);
          setNumPages(doc.numPages);
        }
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load document')));
  }, [id, shareToken, streamUrl, loadBookmarks]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      page.render({ canvasContext: context, viewport });
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, scale]);

  const handleSearchInPdf = async (e) => {
    e.preventDefault();
    if (!pdfDoc || !searchTerm.trim()) return;
    const term = searchTerm.toLowerCase();
    const hits = [];
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.map((it) => it.str).join(' ').toLowerCase();
      if (text.includes(term)) hits.push(i);
    }
    setSearchHits(hits);
    if (hits.length > 0) {
      setPageNum(hits[0]);
      addToast(`Found "${searchTerm}" on ${hits.length} page(s)`);
    } else {
      addToast('No matches found in PDF', 'error');
    }
  };

  const handleAddPageBookmark = async () => {
    try {
      await apiClient.post(`/resources/${id}/page-bookmarks`, {
        pageNumber: pageNum,
        note: bookmarkNote || `Page ${pageNum}`,
      });
      setBookmarkNote('');
      loadBookmarks();
      addToast(`Bookmarked page ${pageNum}`);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleAskAi = async (e) => {
    e.preventDefault();
    if (!aiQuestion.trim()) return;
    setAiLoading(true);
    try {
      const res = await apiClient.post('/ai/ask', {
        resourceId: Number(id),
        question: aiQuestion,
      });
      setAiReply(res.data.data);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              to={`/resources/${id}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Details
            </Link>
            <h1 className="text-sm font-bold text-slate-900">{resource?.title || 'Document Viewer'}</h1>
          </div>

          {resource?.fileType === 'PDF' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700">
                Page {pageNum} / {numPages || '—'}
              </span>
              <button
                type="button"
                disabled={pageNum >= numPages}
                onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-200 p-1.5"
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2.5, Number((s + 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-200 p-1.5"
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          )}

          {resource?.allowDownload && (
            <a
              href={`${streamUrl}${streamUrl.includes('?') ? '&' : '?'}download=true`}
              className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
          )}
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            {error}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Document Canvas */}
            <div className="overflow-auto rounded-2xl border border-slate-200 bg-slate-200/70 p-4 lg:col-span-8">
              {resource?.fileType === 'PDF' ? (
                <div className="flex justify-center">
                  <canvas ref={canvasRef} className="rounded-lg bg-white shadow" />
                </div>
              ) : ['JPG', 'JPEG', 'PNG'].includes(resource?.fileType) ? (
                <img src={streamUrl} alt={resource.title} className="mx-auto max-h-[75vh] rounded-lg" />
              ) : (
                <iframe
                  src={streamUrl}
                  title={resource?.title}
                  className="h-[75vh] w-full rounded-lg bg-white"
                />
              )}
            </div>

            {/* Sidebar: Search, Page Bookmarks & Ask AI */}
            <div className="space-y-4 lg:col-span-4">
              {resource?.fileType === 'PDF' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <form onSubmit={handleSearchInPdf} className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search inside PDF..."
                        className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Find
                    </button>
                  </form>
                  {searchHits.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {searchHits.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPageNum(p)}
                          className="rounded bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-800"
                        >
                          p.{p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Bookmark className="h-4 w-4 text-navy-700" />
                  Page Bookmarks
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={bookmarkNote}
                    onChange={(e) => setBookmarkNote(e.target.value)}
                    placeholder={`Note for page ${pageNum}...`}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddPageBookmark}
                    className="rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark
                  </button>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {pageBookmarks.map((b) => (
                    <li
                      key={b.id}
                      onClick={() => setPageNum(b.pageNumber)}
                      className="cursor-pointer rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs hover:bg-navy-50"
                    >
                      <strong>Page {b.pageNumber}:</strong> {b.note}
                    </li>
                  ))}
                </ul>
              </div>

              {resource?.fileType === 'PDF' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-bold text-navy-900">
                    <Sparkles className="h-4 w-4 text-navy-700" />
                    Ask AI About This PDF
                  </div>
                  <form onSubmit={handleAskAi} className="mt-2 space-y-2">
                    <textarea
                      rows={2}
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      placeholder="Ask a question grounded in this PDF..."
                      className="w-full rounded-lg border border-slate-200 p-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={aiLoading}
                      className="w-full rounded-lg bg-navy-800 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {aiLoading ? 'Thinking...' : 'Ask AI (1 Credit)'}
                    </button>
                  </form>
                  {aiReply && (
                    <div className="mt-3 rounded-xl bg-navy-50 p-3 text-xs text-slate-800">
                      <p className="whitespace-pre-wrap">{aiReply.answer}</p>
                      {aiReply.sources?.length > 0 && (
                        <p className="mt-2 font-semibold text-navy-800">
                          Sources: {aiReply.sources.map((s) => `Page ${s.page}`).join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

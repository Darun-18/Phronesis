import { useEffect, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export default function AiAssistantPage() {
  const { addToast } = useToast();
  const { refreshUser } = useAuth();

  const [pdfs, setPdfs] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [summaryMode, setSummaryMode] = useState('short');
  const [summaryResult, setSummaryResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiClient
      .get('/resources/mine?fileType=PDF')
      .then((res) => {
        const list = [...(res.data.data.owned || []), ...(res.data.data.saved || [])];
        setPdfs(list);
        if (list.length > 0) setSelectedId(String(list[0].id));
      })
      .catch(() => {});
  }, []);

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!selectedId || !question.trim()) return;
    const userMsg = { role: 'user', content: question.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setBusy(true);
    try {
      const res = await apiClient.post('/ai/ask', {
        resourceId: Number(selectedId),
        question: userMsg.content,
        history: messages,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.data.answer,
          sources: res.data.data.sources || [],
        },
      ]);
      refreshUser();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSummarise = async () => {
    if (!selectedId) return;
    setBusy(true);
    try {
      const res = await apiClient.post('/ai/summarise', {
        resourceId: Number(selectedId),
        mode: summaryMode,
      });
      setSummaryResult(res.data.data);
      refreshUser();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">AI Study Assistant</h1>
            <p className="text-sm text-slate-600">
              Ask questions grounded in your PDFs with page citations, or generate structured
              summaries.
            </p>
          </div>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium"
          >
            <option value="">Select a PDF from your notebook...</option>
            {pdfs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Ask My PDF Chat */}
          <div className="flex h-[520px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <h2 className="text-sm font-bold text-slate-900">Ask My PDF (1 Credit / question)</h2>
            <div className="mt-3 flex-1 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
              {messages.length === 0 && (
                <p className="text-xs text-slate-500">
                  Select a PDF and ask a specific question to get an answer with source page
                  references.
                </p>
              )}
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 text-sm ${
                    m.role === 'user'
                      ? 'ml-10 bg-navy-800 text-white'
                      : 'mr-10 border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.sources?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.sources.map((s) => (
                        <span
                          key={s.page}
                          className="rounded bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-800"
                        >
                          Page {s.page}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAsk} className="mt-3 flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a follow-up question..."
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !selectedId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </div>

          {/* PDF Summarisation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-navy-700" />
              <h2 className="text-sm font-bold text-slate-900">PDF Summariser (2 Credits)</h2>
            </div>

            <div className="mt-3 flex gap-2">
              <select
                value={summaryMode}
                onChange={(e) => setSummaryMode(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="short">Short Summary</option>
                <option value="detailed">Detailed Summary</option>
                <option value="unit-wise">Unit-wise Breakdown</option>
              </select>
              <button
                type="button"
                disabled={busy || !selectedId}
                onClick={handleSummarise}
                className="rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                Summarise
              </button>
            </div>

            {summaryResult && (
              <div className="mt-4 space-y-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-4 text-slate-700">
                  <p className="whitespace-pre-wrap">{summaryResult.summary}</p>
                </div>
                {summaryResult.keyConcepts?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-500">Key Concepts</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
                      {summaryResult.keyConcepts.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

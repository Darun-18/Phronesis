
import { useEffect, useState } from 'react';
import { Send, Sparkles, Bot, FileText } from 'lucide-react';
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
  const [loadingPdfs, setLoadingPdfs] = useState(true);

  useEffect(() => {
    let active = true;

    apiClient
      .get('/resources/mine?fileType=PDF')
      .then((res) => {
        if (!active) return;

        const owned = res.data.data.owned || [];
        const saved = res.data.data.saved || [];
        const uniquePdfs = Array.from(
          new Map([...owned, ...saved].map((pdf) => [pdf.id, pdf])).values()
        );

        setPdfs(uniquePdfs);

        if (uniquePdfs.length > 0) {
          setSelectedId(String(uniquePdfs[0].id));
        }
      })
      .catch((err) => {
        if (active) addToast(getErrorMessage(err), 'error');
      })
      .finally(() => {
        if (active) setLoadingPdfs(false);
      });

    return () => {
      active = false;
    };
  }, [addToast]);

  const handleSelectPdf = (value) => {
    setSelectedId(value);
    setMessages([]);
    setSummaryResult(null);
  };

  const handleAsk = async (e) => {
    e.preventDefault();

    if (!selectedId || !question.trim() || busy) return;

    const userQuestion = question.trim();
    const userMsg = { role: 'user', content: userQuestion };
    const previousMessages = messages;

    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setBusy(true);

    try {
      const res = await apiClient.post('/ai/ask', {
        resourceId: Number(selectedId),
        question: userQuestion,
        history: previousMessages,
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
      setMessages((prev) => prev.slice(0, -1));
      setQuestion(userQuestion);
      addToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSummarise = async () => {
    if (!selectedId || busy) return;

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
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Intelligence
          </p>
          <h1 className="text-2xl font-bold text-navy-950">
            AI Study Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask questions about your PDFs and generate structured study summaries.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="mb-2 block text-xs font-semibold text-slate-700">
            Choose a study document
          </label>
          <select
            value={selectedId}
            onChange={(e) => handleSelectPdf(e.target.value)}
            disabled={loadingPdfs || busy}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
          >
            <option value="">
              {loadingPdfs ? 'Loading PDFs...' : 'Select a PDF from your notebook'}
            </option>
            {pdfs.map((pdf) => (
              <option key={pdf.id} value={pdf.id}>
                {pdf.title}
              </option>
            ))}
          </select>
          {!loadingPdfs && pdfs.length === 0 && (
            <p className="mt-2 text-xs text-slate-500">
              No PDFs found. Upload or save a PDF to your notebook first.
            </p>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="flex h-[560px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Bot className="h-5 w-5 text-navy-700" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Ask My PDF
                </h2>
                <p className="text-xs text-slate-500">1 credit per question</p>
              </div>
            </div>

            <div className="mt-3 flex-1 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
              {messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <FileText className="mb-3 h-9 w-9 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">
                    Start a conversation with your PDF
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">
                    Select a document and ask a question. Answers can include source page references.
                  </p>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={`${index}-${message.role}`}
                  className={`rounded-xl p-3 text-sm ${
                    message.role === 'user'
                      ? 'ml-8 bg-navy-800 text-white'
                      : 'mr-8 border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide opacity-70">
                    {message.role === 'user' ? 'You' : 'Phronesis AI'}
                  </p>
                  <p className="whitespace-pre-wrap">{message.content}</p>

                  {message.sources?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {message.sources.map((source, sourceIndex) => (
                        <span
                          key={`${source.page}-${sourceIndex}`}
                          className="rounded-md bg-navy-50 px-2 py-1 text-[11px] font-semibold text-navy-800"
                        >
                          Page {source.page}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {busy && (
                <div className="mr-8 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
                  Phronesis AI is thinking...
                </div>
              )}
            </div>

            <form onSubmit={handleAsk} className="mt-3 flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={busy || !selectedId}
                placeholder="Ask a question about your PDF..."
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none disabled:bg-slate-50"
              />
              <button
                type="submit"
                disabled={busy || !selectedId || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-navy-700" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  PDF Summariser
                </h2>
                <p className="text-xs text-slate-500">2 credits per summary</p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <select
                value={summaryMode}
                onChange={(e) => setSummaryMode(e.target.value)}
                disabled={busy}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="short">Short Summary</option>
                <option value="detailed">Detailed Summary</option>
                <option value="unit-wise">Unit-wise Breakdown</option>
              </select>

              <button
                type="button"
                disabled={busy || !selectedId}
                onClick={handleSummarise}
                className="w-full rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? 'Please wait...' : 'Generate Summary'}
              </button>
            </div>

            {summaryResult ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-800">
                    Summary
                  </h3>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {summaryResult.summary}
                  </p>
                </div>

                {summaryResult.keyConcepts?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Key Concepts
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                      {summaryResult.keyConcepts.map((concept, index) => (
                        <li key={index}>{concept}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <Sparkles className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                <p className="text-xs text-slate-500">
                  Your generated summary will appear here.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}

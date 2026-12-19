
import { useEffect, useState } from 'react';
import { FileBarChart2, GraduationCap, Sparkles } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export default function ExamPrepPage() {
  const { addToast } = useToast();
  const { refreshUser } = useAuth();

  const [pdfs, setPdfs] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [questionType, setQuestionType] = useState('mcq');
  const [difficulty, setDifficulty] = useState('medium');
  const [questions, setQuestions] = useState([]);
  const [pypAnalysis, setPypAnalysis] = useState(null);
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
    setQuestions([]);
    setPypAnalysis(null);
  };

  const handleQuiz = async () => {
    if (!selectedId || busy) return;

    setBusy(true);

    try {
      const res = await apiClient.post('/ai/generate-quiz', {
        resourceId: Number(selectedId),
        questionType,
        difficulty,
        count: 5,
      });

      setQuestions(res.data.data.questions || []);
      refreshUser();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePyp = async () => {
    if (!selectedId || busy) return;

    setBusy(true);

    try {
      const res = await apiClient.post('/ai/analyse-pyp', {
        resourceId: Number(selectedId),
      });

      setPypAnalysis(res.data.data.analysis);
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
            Phronesis Learning Tools
          </p>
          <h1 className="text-2xl font-bold text-navy-950">
            Exam Preparation Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate practice questions and analyse previous-year question papers using your study documents.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="mb-2 block text-xs font-semibold text-slate-700">
            Select study document
          </label>
          <select
            value={selectedId}
            onChange={(e) => handleSelectPdf(e.target.value)}
            disabled={loadingPdfs || busy}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            <option value="">
              {loadingPdfs ? 'Loading PDFs...' : 'Select a PDF...'}
            </option>
            {pdfs.map((pdf) => (
              <option key={pdf.id} value={pdf.id}>
                {pdf.title}
              </option>
            ))}
          </select>

          {!loadingPdfs && pdfs.length === 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Upload or save a PDF to your notebook before generating questions.
            </p>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-navy-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Practice Question Generator
                </h2>
                <p className="text-xs text-slate-500">3 credits per generation</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Question Type
                </label>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value)}
                  disabled={busy}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="mcq">MCQs</option>
                  <option value="two_mark">2-Mark Short Questions</option>
                  <option value="five_mark">5-Mark Analytical</option>
                  <option value="ten_mark">10-Mark Essay</option>
                  <option value="true_false">True / False</option>
                  <option value="fill_blanks">Fill in the Blanks</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  disabled={busy}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handleQuiz}
              className="mt-4 w-full rounded-xl bg-navy-800 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="inline-flex items-center justify-center gap-2">
                <Sparkles className="h-4 w-4" />
                {busy ? 'Processing...' : 'Generate 5 Practice Questions'}
              </span>
            </button>

            {questions.length > 0 && (
              <div className="mt-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Generated Questions
                </h3>

                {questions.map((question, index) => (
                  <div key={index} className="rounded-xl bg-slate-50 p-4 text-sm">
                    <p className="font-semibold text-slate-900">
                      Q{index + 1}. {question.question}
                    </p>

                    {question.options?.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
                        {question.options.map((option, optionIndex) => (
                          <li key={optionIndex}>{option}</li>
                        ))}
                      </ul>
                    )}

                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs font-semibold text-navy-700">
                        Reveal answer
                      </summary>
                      <p className="mt-2 rounded-lg bg-white p-3 text-xs text-emerald-800">
                        {question.answer}
                      </p>
                    </details>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileBarChart2 className="h-5 w-5 text-navy-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Previous-Year Paper Analysis
                </h2>
                <p className="text-xs text-slate-500">5 credits per analysis</p>
              </div>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              Analyse a previous-year question paper to identify repeated topics, unit distribution, and historical patterns. This analysis does not guarantee future exam questions.
            </p>

            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handlePyp}
              className="mt-4 w-full rounded-xl border border-navy-800 bg-navy-50 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? 'Processing...' : 'Analyse Question Paper'}
            </button>

            {pypAnalysis && (
              <div className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-navy-800">
                    Detected Document Type
                  </p>
                  <p className="mt-1 font-semibold">
                    {pypAnalysis.document_type || 'Not specified'}
                  </p>
                </div>

                {pypAnalysis.patterns_summary && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Pattern Summary
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">
                      {pypAnalysis.patterns_summary}
                    </p>
                  </div>
                )}

                {pypAnalysis.repeated_topics?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Repeated Topics
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                      {pypAnalysis.repeated_topics.map((topic, index) => (
                        <li key={index}>{topic}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}

import { useEffect, useState } from 'react';
import { FileBarChart2, GraduationCap } from 'lucide-react';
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

  const handleQuiz = async () => {
    if (!selectedId) return;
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
    if (!selectedId) return;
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
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">Exam Preparation Studio</h1>
            <p className="text-sm text-slate-600">
              Generate practice quizzes or analyse historical patterns in previous-year question
              papers.
            </p>
          </div>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select PDF...</option>
            {pdfs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Question Generator */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-navy-700" />
              <h2 className="text-base font-bold text-slate-900">
                Practice Question Generator (3 Credits)
              </h2>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="mcq">MCQs</option>
                <option value="two_mark">2-Mark Short Questions</option>
                <option value="five_mark">5-Mark Analytical</option>
                <option value="ten_mark">10-Mark Essay</option>
                <option value="true_false">True / False</option>
                <option value="fill_blanks">Fill in the Blanks</option>
              </select>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handleQuiz}
              className="mt-4 w-full rounded-xl bg-navy-800 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {busy ? 'Generating...' : 'Generate Practice Questions'}
            </button>

            <div className="mt-5 space-y-3">
              {questions.map((q, idx) => (
                <div key={idx} className="rounded-xl bg-slate-50 p-4 text-sm">
                  <p className="font-semibold text-slate-900">
                    Q{idx + 1}. {q.question}
                  </p>
                  {q.options && (
                    <ul className="mt-2 list-disc pl-5 text-xs text-slate-700">
                      {q.options.map((opt, i) => (
                        <li key={i}>{opt}</li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-xs font-semibold text-emerald-700">
                    Answer: {q.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Previous-Year Paper Intelligence */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileBarChart2 className="h-5 w-5 text-navy-700" />
              <h2 className="text-base font-bold text-slate-900">
                Previous-Year Paper Intelligence (5 Credits)
              </h2>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Identifies repeated topics, unit distribution, and historical patterns (does not claim
              to predict future exam papers with certainty).
            </p>
            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handlePyp}
              className="mt-4 w-full rounded-xl border border-navy-800 bg-navy-50 py-2.5 text-sm font-semibold text-navy-900 disabled:opacity-40"
            >
              Analyse Question Paper
            </button>

            {pypAnalysis && (
              <div className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <p className="text-xs font-bold uppercase text-navy-800">
                  Detected Type: {pypAnalysis.document_type}
                </p>
                <p>{pypAnalysis.patterns_summary}</p>
                {pypAnalysis.repeated_topics?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-900">Repeated Topics:</p>
                    <ul className="mt-1 list-disc pl-5 text-xs">
                      {pypAnalysis.repeated_topics.map((t, i) => (
                        <li key={i}>{t}</li>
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

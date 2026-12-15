import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Layers, Sparkles } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export default function FlashcardsPage() {
  const { addToast } = useToast();
  const { refreshUser } = useAuth();
  const [pdfs, setPdfs] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [cards, setCards] = useState([]);
  const [flipped, setFlipped] = useState({});
  const [generating, setGenerating] = useState(false);

  const loadCards = useCallback(() => {
    apiClient
      .get('/ai/flashcards')
      .then((res) => setCards(res.data.data.flashcards || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadCards();
    apiClient
      .get('/resources/mine?fileType=PDF')
      .then((res) => {
        const list = [...(res.data.data.owned || []), ...(res.data.data.saved || [])];
        setPdfs(list);
        if (list.length > 0) setSelectedId(String(list[0].id));
      })
      .catch(() => {});
  }, [loadCards]);

  const handleGenerate = async () => {
    if (!selectedId) return;
    setGenerating(true);
    try {
      await apiClient.post('/ai/generate-flashcards', {
        resourceId: Number(selectedId),
        count: 6,
        saveToDeck: true,
      });
      addToast('Generated and saved flashcards!');
      loadCards();
      refreshUser();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const toggleMastered = async (id) => {
    try {
      await apiClient.patch(`/ai/flashcards/${id}/mastered`);
      loadCards();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">Revision Flashcards</h1>
            <p className="text-sm text-slate-600">
              Generate Q&amp;A flashcards from your study PDFs and track mastery.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
            <button
              type="button"
              disabled={generating || !selectedId}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              {generating ? 'Generating...' : 'Generate (2 Credits)'}
            </button>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            <Layers className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            No flashcards saved yet. Select a PDF above to generate your first deck.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((c) => {
              const isFlipped = Boolean(flipped[c.id]);
              return (
                <div
                  key={c.id}
                  onClick={() => setFlipped((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}
                  className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-navy-300"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase text-navy-700">
                      <span>{isFlipped ? 'Answer' : 'Question'}</span>
                      <span>Click to flip</span>
                    </div>
                    <p className="mt-3 text-sm font-medium text-slate-900">
                      {isFlipped ? c.answer : c.question}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="truncate text-[11px] text-slate-500">
                      {c.resource?.title || 'Study Deck'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMastered(c.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                        c.mastered
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {c.mastered ? 'Mastered' : 'Mark Mastered'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

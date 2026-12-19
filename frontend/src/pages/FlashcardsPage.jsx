
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Layers, Sparkles, RotateCcw } from 'lucide-react';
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
  const [loading, setLoading] = useState(true);

  const loadCards = useCallback(async () => {
    try {
      const res = await apiClient.get('/ai/flashcards');
      setCards(res.data.data.flashcards || []);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    let active = true;

    loadCards();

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
      });

    return () => {
      active = false;
    };
  }, [loadCards, addToast]);

  const handleGenerate = async () => {
    if (!selectedId || generating) return;

    setGenerating(true);

    try {
      await apiClient.post('/ai/generate-flashcards', {
        resourceId: Number(selectedId),
        count: 6,
        saveToDeck: true,
      });

      addToast('Generated and saved flashcards!');
      setFlipped({});
      await loadCards();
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
      await loadCards();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const toggleCard = (id) => {
    setFlipped((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Learning Tools
          </p>
          <h1 className="text-2xl font-bold text-navy-950">
            Revision Flashcards
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Turn your study PDFs into question-and-answer cards and track your progress.
          </p>
        </div>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            <option value="">Select a PDF...</option>
            {pdfs.map((pdf) => (
              <option key={pdf.id} value={pdf.id}>
                {pdf.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={generating || !selectedId}
            onClick={handleGenerate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            {generating ? 'Generating...' : 'Generate 6 Cards (2 Credits)'}
          </button>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Your Flashcards
          </h2>
          <p className="text-xs text-slate-500">
            {cards.length} cards · {cards.filter((card) => card.mastered).length} mastered
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-48 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Layers className="mx-auto mb-3 h-8 w-8 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-800">
              No flashcards yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Select a PDF and generate your first set of revision cards.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const isFlipped = Boolean(flipped[card.id]);

              return (
                <div
                  key={card.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Flashcard: ${card.question}. Activate to reveal the answer.`}
                  onClick={() => toggleCard(card.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleCard(card.id);
                    }
                  }}
                  className="flex min-h-52 cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-navy-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-navy-500"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-navy-700">
                        {isFlipped ? 'Answer' : 'Question'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <RotateCcw className="h-3 w-3" />
                        Flip card
                      </span>
                    </div>

                    <p className="mt-4 whitespace-pre-wrap text-sm font-medium leading-6 text-slate-900">
                      {isFlipped ? card.answer : card.question}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="min-w-0 truncate text-[11px] text-slate-500">
                      {card.resource?.title || 'Study Deck'}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMastered(card.id);
                      }}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                        card.mastered
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {card.mastered ? 'Mastered' : 'Mark Mastered'}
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

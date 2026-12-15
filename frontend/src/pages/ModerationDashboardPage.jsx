import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ModerationDashboardPage() {
  const { addToast } = useToast();
  const [reports, setReports] = useState([]);

  const loadReports = useCallback(() => {
    apiClient
      .get('/moderation/reports')
      .then((r) => setReports(r.data.data.reports || []))
      .catch((err) => addToast(getErrorMessage(err), 'error'));
  }, [addToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleAction = async (reportId, status, resourceAction) => {
    try {
      await apiClient.patch(`/moderation/reports/${reportId}`, {
        status,
        resourceAction,
        resolutionNote: resourceAction
          ? `Action taken: ${resourceAction}`
          : `Report marked ${status}`,
      });
      addToast('Moderation action applied');
      loadReports();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Moderation &amp; Takedown Queue</h1>
          <p className="text-sm text-slate-600">
            Review copyright complaints, spam, and inappropriate material reports.
          </p>
        </div>

        {reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No reports in queue.
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">
                        {rep.reason}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {rep.status}
                      </span>
                    </div>
                    <Link
                      to={`/resources/${rep.resource?.id}`}
                      className="mt-2 block text-base font-bold text-slate-900 hover:text-navy-800"
                    >
                      {rep.resource?.title} (Status: {rep.resource?.status})
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      Reported by {rep.reporter?.name} ({rep.reporter?.email}) &bull; Owner:{' '}
                      {rep.resource?.owner?.name}
                    </p>
                    {rep.details && <p className="mt-2 text-sm text-slate-700">{rep.details}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAction(rep.id, 'DISMISSED', null)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(rep.id, 'RESOLVED', 'RESTRICT')}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Restrict Resource
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(rep.id, 'RESOLVED', 'REMOVE')}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Remove Takedown
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

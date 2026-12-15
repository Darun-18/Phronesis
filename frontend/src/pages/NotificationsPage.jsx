import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function NotificationsPage() {
  const { addToast } = useToast();
  const [notifications, setNotifications] = useState([]);

  const load = useCallback(() => {
    apiClient
      .get('/users/notifications')
      .then((res) => setNotifications(res.data.data.notifications || []))
      .catch((err) => addToast(getErrorMessage(err), 'error'));
  }, [addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    await apiClient.patch(`/users/notifications/${id}/read`);
    load();
  };

  const markAll = async () => {
    await apiClient.patch('/users/notifications/read-all');
    load();
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">Notifications</h1>
            <p className="text-sm text-slate-600">
              Saved resource version updates, comments, moderation notices, and plan alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        </div>

        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              <Bell className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-4 shadow-sm ${
                  n.isRead ? 'border-slate-200 bg-white' : 'border-navy-200 bg-navy-50/70'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  {n.link && (
                    <Link
                      to={n.link}
                      className="mt-2 inline-block text-xs font-semibold text-navy-700 hover:underline"
                    >
                      Open related page
                    </Link>
                  )}
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-navy-800 shadow-sm"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}

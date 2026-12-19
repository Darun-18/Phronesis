
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Clock } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function NotificationsPage() {
  const { addToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get('/users/notifications');
      setNotifications(res.data.data.notifications || []);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await apiClient.patch(`/users/notifications/${id}/read`);

      setNotifications((prev) =>
        prev.map((notification) =>
          notification.id === id
            ? { ...notification, isRead: true }
            : notification
        )
      );
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const markAll = async () => {
    const unread = notifications.some((notification) => !notification.isRead);

    if (!unread || updating) return;

    setUpdating(true);

    try {
      await apiClient.patch('/users/notifications/read-all');

      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          isRead: true,
        }))
      );

      addToast('All notifications marked as read');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const formatDate = (value) => {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
              Phronesis Updates
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-navy-950">
                Notifications
              </h1>

              {unreadCount > 0 && (
                <span className="rounded-full bg-navy-100 px-2.5 py-1 text-xs font-semibold text-navy-800">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <p className="mt-1 text-sm text-slate-600">
              Stay updated on resource changes, comments, moderation notices, and account activity.
            </p>
          </div>

          <button
            type="button"
            onClick={markAll}
            disabled={unreadCount === 0 || updating || loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCheck className="h-4 w-4" />
            {updating ? 'Updating...' : 'Mark all as read'}
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
              <Bell className="h-6 w-6 text-slate-500" />
            </div>

            <h2 className="text-sm font-semibold text-slate-800">
              You're all caught up
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              New updates and alerts will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`rounded-2xl border p-4 shadow-sm transition ${
                  notification.isRead
                    ? 'border-slate-200 bg-white'
                    : 'border-navy-200 bg-navy-50/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      notification.isRead
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-white text-navy-700'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        {notification.title}
                      </h2>

                      {!notification.isRead && (
                        <span className="h-2 w-2 rounded-full bg-navy-700" />
                      )}
                    </div>

                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                      {notification.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatDate(notification.createdAt)}
                      </span>

                      <div className="flex flex-wrap items-center gap-3">
                        {notification.link && (
                          <Link
                            to={notification.link}
                            className="text-xs font-semibold text-navy-700 hover:underline"
                          >
                            Open related page
                          </Link>
                        )}

                        {!notification.isRead && (
                          <button
                            type="button"
                            onClick={() => markRead(notification.id)}
                            className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 shadow-sm transition hover:bg-navy-100"
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

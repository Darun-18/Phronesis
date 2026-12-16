import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  FileText,
  Folder,
  Globe,
  HardDrive,
  Sparkles,
  Upload,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatBytes } from '../components/ResourceCard';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .get('/users/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(getErrorMessage(err, 'Failed to load dashboard')))
      .finally(() => setLoading(false));
  }, []);

  const membership = user?.membership;

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Welcome Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">Welcome back, {user?.name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {membership?.college?.name || 'College not set'} &bull;{' '}
              {membership?.department?.name || 'Department not set'} &bull;{' '}
              {membership?.programme?.name || 'Programme not set'}
              {membership?.course?.name ? ` • ${membership.course.name}` : ''} &bull; Semester{' '}
              {membership?.currentSemester || 1}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Globe className="h-4 w-4 text-navy-700" />
              Shared Library
            </Link>
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900"
            >
              <Upload className="h-4 w-4" />
              Upload Document
            </Link>
          </div>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {data && (
          <>
            {/* KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase">Personal Documents</span>
                  <FileText className="h-4 w-4 text-navy-700" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy-950">
                  {data.stats.totalPersonalDocuments}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  +{data.stats.totalSavedResources} saved library references
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase">Storage Usage</span>
                  <HardDrive className="h-4 w-4 text-navy-700" />
                </div>
                <p className="mt-3 text-2xl font-extrabold text-navy-950">
                  {formatBytes(data.stats.storageUsedBytes)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  of {data.stats.storageLimitMb} MB ({data.stats.planName} Plan)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase">AI Credit Balance</span>
                  <Sparkles className="h-4 w-4 text-navy-700" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy-950">
                  {data.stats.aiCredits}
                </p>
                <Link
                  to="/subscription"
                  className="mt-1 inline-block text-xs font-semibold text-navy-700 hover:underline"
                >
                  Manage plan &amp; credits
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase">Personal Folders</span>
                  <Folder className="h-4 w-4 text-navy-700" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy-950">
                  {data.folders.length}
                </p>
                <Link
                  to="/folders"
                  className="mt-1 inline-block text-xs font-semibold text-navy-700 hover:underline"
                >
                  Organise folders
                </Link>
              </div>
            </div>

            {/* Content Grid */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Recent Uploads */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">Recent Uploads</h2>
                  <Link
                    to="/notebook"
                    className="text-xs font-semibold text-navy-700 hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {data.recentUploads.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No documents uploaded yet. Click Upload Document to add your first note.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100">
                    {data.recentUploads.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-3">
                        <div>
                          <Link
                            to={`/resources/${item.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-navy-800"
                          >
                            {item.title}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {item.fileType} &bull; {formatBytes(item.fileSize)} &bull;{' '}
                            {item.visibility}
                          </p>
                        </div>
                        <Link
                          to={`/resources/${item.id}/view`}
                          className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Open
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                <h2 className="mt-8 text-base font-bold text-slate-900">Recently Opened</h2>
                {data.recentlyOpened.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No recently opened resources yet.</p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {data.recentlyOpened.map((res, idx) => (
                      <Link
                        key={`${res.id}-${idx}`}
                        to={`/resources/${res.id}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:border-navy-300"
                      >
                        {res.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Favourites & Notifications */}
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Bookmark className="h-4 w-4 text-navy-700" />
                    <h2 className="text-base font-bold text-slate-900">Favourite Resources</h2>
                  </div>
                  {data.favourites.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      Bookmark important notes to reach them quickly here.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {data.favourites.map((fav) => (
                        <li key={fav.id}>
                          <Link
                            to={`/resources/${fav.id}`}
                            className="block rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-navy-50"
                          >
                            {fav.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-navy-700" />
                      <h2 className="text-base font-bold text-slate-900">Recent Notifications</h2>
                    </div>
                    <Link
                      to="/notifications"
                      className="text-xs font-semibold text-navy-700 hover:underline"
                    >
                      All
                    </Link>
                  </div>
                  {data.notifications.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">You are all caught up.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {data.notifications.map((n) => (
                        <li
                          key={n.id}
                          className={`rounded-xl p-2.5 text-xs ${
                            n.isRead ? 'bg-slate-50 text-slate-600' : 'bg-navy-50 text-navy-950'
                          }`}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

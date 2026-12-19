
import { useCallback, useEffect, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AcademicManagementPanel from '../components/AcademicManagementPanel';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);

    try {
      const requests = [
        apiClient.get('/admin/stats'),
      ];

      if (isSuperAdmin) {
        requests.push(
          apiClient.get('/admin/users'),
          apiClient.get('/subscriptions/plans'),
          apiClient.get('/admin/settings')
        );
      }

      const results = await Promise.all(requests);

      setStats(results[0].data.data);

      if (isSuperAdmin) {
        setUsers(results[1].data.data.users || []);
        setPlans(results[2].data.data.plans || []);
        setSettings(results[3].data.data.settings || []);
      }
    } catch (err) {
      addToast(getErrorMessage(err, 'Unable to load admin dashboard'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRoleChange = async (userId, role) => {
    setSaving(`role-${userId}`);

    try {
      await apiClient.patch(`/admin/users/${userId}`, { role });
      addToast('User role updated successfully');
      await loadAll();
    } catch (err) {
      addToast(getErrorMessage(err, 'Unable to update user role'), 'error');
    } finally {
      setSaving('');
    }
  };

  const handlePlanPriceUpdate = async (plan, priceInr) => {
    const newPrice = Number(priceInr);

    if (!Number.isFinite(newPrice) || newPrice < 0) {
      addToast('Enter a valid subscription price', 'error');
      return;
    }

    setSaving(`plan-${plan.id}`);

    try {
      await apiClient.post('/admin/plans', {
        ...plan,
        priceInr: newPrice,
      });

      addToast(`Updated ${plan.name} price`);
      await loadAll();
    } catch (err) {
      addToast(getErrorMessage(err, 'Unable to update plan price'), 'error');
    } finally {
      setSaving('');
    }
  };

  const handleSettingSave = async (settingKey, settingVal) => {
    setSaving(`setting-${settingKey}`);

    try {
      await apiClient.patch('/admin/settings', {
        settingKey,
        settingVal,
      });

      addToast(`Saved ${settingKey}`);
      await loadAll();
    } catch (err) {
      addToast(getErrorMessage(err, 'Unable to save setting'), 'error');
    } finally {
      setSaving('');
    }
  };

  const statCards = stats
    ? [
        ['Users', stats.totalUsers ?? 0],
        ['Institutions', stats.totalColleges ?? 0],
        ['Total Resources', stats.totalResources ?? 0],
        ['Public Resources', stats.publicResources ?? 0],
        ['Open Reports', stats.openReports ?? 0],
        ['AI Requests', stats.aiStats?.totalRequests ?? 0],
      ]
    : [];

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Header */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Administration
          </p>

          <h1 className="text-2xl font-bold text-navy-950">
            {isSuperAdmin ? 'Super Admin Console' : 'College Admin Console'}
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            {isSuperAdmin
              ? 'Manage institutions, academic structures, users, subscriptions, and platform settings.'
              : 'Manage departments, programmes, courses, semesters, subjects, and units for your institution.'}
          </p>
        </div>

        {/* Statistics */}
        {loading && !stats ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading dashboard statistics...
          </div>
        ) : stats ? (
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {statCards.map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <p className="text-xs font-semibold text-slate-500">
                  {label}
                </p>

                <p className="mt-2 text-2xl font-extrabold text-navy-950">
                  {value}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {/* Academic Management */}
        <section>
          <AcademicManagementPanel
            isSuperAdmin={isSuperAdmin}
            onMutated={loadAll}
          />
        </section>

        {/* Super Admin Sections */}
        {isSuperAdmin && (
          <>
            {/* Subscription Plans and AI Settings */}
            <div className="grid gap-6 lg:grid-cols-2">

              {/* Subscription Plans */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Subscription Plans
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Manage Phronesis subscription pricing.
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {plans.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No subscription plans available.
                    </p>
                  ) : (
                    plans.map((plan) => (
                      <div
                        key={plan.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {plan.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {plan.monthlyCredits} credits · {plan.storageLimitMb} MB
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">₹</span>

                          <input
                            key={`${plan.id}-${plan.priceInr}`}
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={plan.priceInr}
                            disabled={saving === `plan-${plan.id}`}
                            onBlur={(e) => {
                              if (Number(e.target.value) !== Number(plan.priceInr)) {
                                handlePlanPriceUpdate(plan, e.target.value);
                              }
                            }}
                            className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-50"
                            aria-label={`Price for ${plan.name}`}
                          />

                          {saving === `plan-${plan.id}` && (
                            <span className="text-xs text-slate-500">
                              Saving...
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* AI Settings */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    AI Credit Cost Settings
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Configure credit consumption for AI services.
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {settings.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No platform settings available.
                    </p>
                  ) : (
                    settings.map((setting) => (
                      <div
                        key={setting.settingKey}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3"
                      >
                        <span className="break-all text-xs font-semibold text-slate-700">
                          {setting.settingKey}
                        </span>

                        <div className="flex items-center gap-2">
                          <input
                            key={`${setting.settingKey}-${setting.settingVal}`}
                            type="text"
                            defaultValue={setting.settingVal}
                            disabled={saving === `setting-${setting.settingKey}`}
                            onBlur={(e) => {
                              if (e.target.value !== String(setting.settingVal)) {
                                handleSettingSave(
                                  setting.settingKey,
                                  e.target.value
                                );
                              }
                            }}
                            className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs disabled:opacity-50"
                            aria-label={`Value for ${setting.settingKey}`}
                          />

                          {saving === `setting-${setting.settingKey}` && (
                            <span className="text-xs text-slate-500">
                              Saving...
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* User Management */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  User Management
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  View registered users and manage their platform roles.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-3 pr-4">Name</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Role</th>
                      <th className="py-3">Credits</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {users.map((userItem) => (
                      <tr key={userItem.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-900">
                          {userItem.name}
                        </td>

                        <td className="py-3 pr-4 text-slate-600">
                          {userItem.email}
                        </td>

                        <td className="py-3 pr-4">
                          <select
                            value={userItem.role}
                            disabled={saving === `role-${userItem.id}`}
                            onChange={(e) =>
                              handleRoleChange(userItem.id, e.target.value)
                            }
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs disabled:opacity-50"
                            aria-label={`Role for ${userItem.name}`}
                          >
                            {[
                              'STUDENT',
                              'MODERATOR',
                              'COLLEGE_ADMIN',
                              'SUPER_ADMIN',
                            ].map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 text-slate-700">
                          {userItem.aiCredits ?? 0}
                        </td>
                      </tr>
                    ))}

                    {users.length === 0 && (
                      <tr>
                        <td
                          colSpan="4"
                          className="py-8 text-center text-sm text-slate-500"
                        >
                          No users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* Refresh */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh Dashboard'}
          </button>
        </div>

      </div>
    </AppLayout>
  );
}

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

  const loadAll = useCallback(() => {
    apiClient.get('/admin/stats').then((r) => setStats(r.data.data)).catch(() => {});
    if (isSuperAdmin) {
      apiClient.get('/admin/users').then((r) => setUsers(r.data.data.users || [])).catch(() => {});
      apiClient
        .get('/subscriptions/plans')
        .then((r) => setPlans(r.data.data.plans || []))
        .catch(() => {});
      apiClient
        .get('/admin/settings')
        .then((r) => setSettings(r.data.data.settings || []))
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRoleChange = async (userId, role) => {
    try {
      await apiClient.patch(`/admin/users/${userId}`, { role });
      addToast('User role updated');
      loadAll();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handlePlanPriceUpdate = async (plan, priceInr) => {
    try {
      await apiClient.post('/admin/plans', {
        ...plan,
        priceInr: Number(priceInr),
      });
      addToast(`Updated ${plan.name} price`);
      loadAll();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleSettingSave = async (settingKey, settingVal) => {
    try {
      await apiClient.patch('/admin/settings', { settingKey, settingVal });
      addToast(`Saved ${settingKey}`);
      loadAll();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">
            {isSuperAdmin ? 'Super Admin Console' : 'College Admin Console'}
          </h1>
          <p className="text-sm text-slate-600">
            {isSuperAdmin
              ? 'Manage universities, colleges, academic structures, user roles, pricing, and platform statistics.'
              : 'Manage departments, programmes, courses, semesters, subjects, and units for your institution.'}
          </p>
        </div>

        {stats && (
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Users', stats.totalUsers],
              ['Institutions', stats.totalColleges],
              ['Total Resources', stats.totalResources],
              ['Public Resources', stats.publicResources],
              ['Open Reports', stats.openReports],
              ['AI Requests', stats.aiStats?.totalRequests || 0],
            ].map(([label, val]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-extrabold text-navy-950">{val}</p>
              </div>
            ))}
          </div>
        )}

        {/* Complete University & Academic Structure Management */}
        <AcademicManagementPanel isSuperAdmin={isSuperAdmin} onMutated={loadAll} />

        {/* Super Admin Only Sections */}
        {isSuperAdmin && (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Configurable Subscription Plans
                </h2>
                <div className="mt-3 space-y-3">
                  {plans.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.monthlyCredits} credits &bull; {p.storageLimitMb} MB
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs">₹</span>
                        <input
                          type="number"
                          defaultValue={p.priceInr}
                          onBlur={(e) => handlePlanPriceUpdate(p, e.target.value)}
                          className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">AI Credit Cost Settings</h2>
                <div className="mt-3 space-y-2.5">
                  {settings.map((s) => (
                    <div
                      key={s.settingKey}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2 text-xs"
                    >
                      <span className="font-mono font-semibold text-slate-700">{s.settingKey}</span>
                      <input
                        type="text"
                        defaultValue={s.settingVal}
                        onBlur={(e) => handleSettingSave(s.settingKey, e.target.value)}
                        className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">User Management</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2">Name</th>
                      <th className="py-2">Email</th>
                      <th className="py-2">Role</th>
                      <th className="py-2">Credits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 font-semibold">{u.name}</td>
                        <td className="py-2.5 text-slate-600">{u.email}</td>
                        <td className="py-2.5">
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            {['STUDENT', 'MODERATOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5">{u.aiCredits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

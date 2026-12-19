
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LockKeyhole, ShieldAlert } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [changingPassword, setChangingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const updatePassword = (key, value) => {
    setPasswords((prev) => ({ ...prev, [key]: value }));
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (changingPassword) return;

    if (passwords.newPassword !== passwords.confirmPassword) {
      addToast('New password and confirmation do not match', 'error');
      return;
    }

    if (passwords.currentPassword === passwords.newPassword) {
      addToast('Your new password must be different from your current password', 'error');
      return;
    }

    setChangingPassword(true);

    try {
      await apiClient.post('/auth/change-password', passwords);

      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });

      addToast('Password changed successfully');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount) return;

    const confirmed = window.confirm(
      'Are you sure you want to permanently delete your account? This action cannot be undone.'
    );

    if (!confirmed) return;

    setDeletingAccount(true);

    try {
      await apiClient.delete('/users/me');
      await logout();
      navigate('/');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
      setDeletingAccount(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none';

  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Account
          </p>
          <h1 className="text-2xl font-bold text-navy-950">
            Account Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your password and account security.
          </p>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-5 w-5 text-navy-700" />
            <h2 className="text-base font-bold text-slate-900">
              Change Password
            </h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              required
              autoComplete="current-password"
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => updatePassword('currentPassword', e.target.value)}
              placeholder="Enter current password"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              New Password
            </label>
            <input
              required
              minLength={8}
              autoComplete="new-password"
              type="password"
              value={passwords.newPassword}
              onChange={(e) => updatePassword('newPassword', e.target.value)}
              placeholder="Minimum 8 characters"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Confirm New Password
            </label>
            <input
              required
              minLength={8}
              autoComplete="new-password"
              type="password"
              value={passwords.confirmPassword}
              onChange={(e) => updatePassword('confirmPassword', e.target.value)}
              placeholder="Re-enter new password"
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={changingPassword}
            className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
          >
            {changingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <section className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-red-700" />
            <h2 className="text-base font-bold text-red-900">
              Danger Zone
            </h2>
          </div>

          <p className="mt-2 text-sm leading-6 text-red-800">
            Permanently delete your Phronesis account. You may lose access to your profile and associated personal data.
          </p>

          <button
            type="button"
            disabled={deletingAccount}
            onClick={handleDeleteAccount}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {deletingAccount ? 'Deleting Account...' : 'Delete Account'}
          </button>
        </section>
      </div>
    </AppLayout>
  );
}

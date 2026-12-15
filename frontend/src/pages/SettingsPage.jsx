import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/auth/change-password', passwords);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      addToast('Password changed successfully');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure you want to permanently delete your account?')) return;
    try {
      await apiClient.delete('/users/me');
      await logout();
      navigate('/');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Account Settings</h1>
          <p className="text-sm text-slate-600">Manage password security and account lifecycle.</p>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">Change Password</h2>
          <input
            required
            type="password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            placeholder="Current password"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <input
            required
            minLength={8}
            type="password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            placeholder="New password (min 8 characters)"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <input
            required
            minLength={8}
            type="password"
            value={passwords.confirmPassword}
            onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
            placeholder="Confirm new password"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Update Password
          </button>
        </form>

        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="text-base font-bold text-red-900">Danger Zone</h2>
          <p className="mt-1 text-sm text-red-800">
            Deleting your account deactivates access and removes your personal profile.
          </p>
          <button
            type="button"
            onClick={handleDeleteAccount}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Delete Account
          </button>
        </div>
      </div>
    </AppLayout>
  );
}

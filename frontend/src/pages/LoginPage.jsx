
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiClient, getErrorMessage } from '../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [emailNotVerified, setEmailNotVerified] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEmailNotVerified(false);
    setSubmitting(true);

    try {
      const user = await login(email.trim(), password);

      addToast(`Welcome back, ${user.name}`);

      if (user.role === 'SUPER_ADMIN') {
        navigate('/admin');
      } else if (user.role === 'MODERATOR') {
        navigate('/moderation');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid credentials'));

      const responseData = err.response?.data;
      const errorCode =
        responseData?.code || responseData?.error?.code;

      const errorMessage =
        responseData?.message ||
        responseData?.error?.message ||
        '';

      if (
        errorCode === 'EMAIL_NOT_VERIFIED' ||
        (err.response?.status === 403 &&
          errorMessage.toLowerCase().includes('verif'))
      ) {
        setEmailNotVerified(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }

    setResending(true);

    try {
      const response = await apiClient.post(
        '/auth/resend-verification',
        { email: email.trim() }
      );

      addToast(
        response.data.message ||
          'If an unverified account exists, a verification email will be sent.'
      );
    } catch (err) {
      setError(
        getErrorMessage(err, 'Unable to resend verification email.')
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

          <h1 className="text-2xl font-bold text-navy-950">
            Sign in to your Notebook
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Access your personal folders, saved resources, and AI study assistant.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {emailNotVerified && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                Email verification required
              </p>

              <p className="mt-1 text-sm text-amber-800">
                Please verify your email address before signing in.
              </p>

              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resending}
                className="mt-3 text-sm font-semibold text-amber-900 underline disabled:opacity-50"
              >
                {resending
                  ? 'Sending verification email...'
                  : 'Resend verification email'}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Email Address
              </label>

              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>

                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-navy-700 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-900 disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>

          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New here?{' '}
            <Link
              to="/register"
              className="font-semibold text-navy-800 hover:underline"
            >
              Create free account
            </Link>
          </p>

        </div>
      </div>
    </PublicLayout>
  );
}

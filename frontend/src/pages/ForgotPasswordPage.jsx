
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import PublicLayout from '../layouts/PublicLayout';
import { apiClient, getErrorMessage } from '../services/api';

export default function ForgotPasswordPage() {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const isReset = pathname === '/reset-password';
  const isVerify = pathname === '/verify-email';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const verificationStarted = useRef(false);

  useEffect(() => {
    if (!isVerify) return;

    if (!token) {
      setError('Verification token is missing. Please use the link sent to your email.');
      return;
    }

    if (verificationStarted.current) return;
    verificationStarted.current = true;

    const verifyEmail = async () => {
      setSubmitting(true);
      setError('');
      setStatusMsg('');

      try {
        const res = await apiClient.post('/auth/verify-email', { token });

        setStatusMsg(
          res.data.message || 'Your email has been verified successfully!'
        );
      } catch (err) {
        setError(
          getErrorMessage(
            err,
            'Email verification failed. The link may have expired.'
          )
        );
      } finally {
        setSubmitting(false);
      }
    };

    verifyEmail();
  }, [isVerify, token]);

  const handleForgot = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSubmitting(true);

    try {
      const res = await apiClient.post('/auth/forgot-password', {
        email: email.trim(),
      });

      setStatusMsg(
        res.data.message ||
          'If the account exists, a password reset link has been sent.'
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to send the reset link.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    if (!token) {
      setError('Password reset token is missing. Please use the link sent to your email.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);

    try {
      const res = await apiClient.post('/auth/reset-password', {
        token,
        password,
        confirmPassword,
      });

      setStatusMsg(
        res.data.message ||
          'Password updated successfully. You can now sign in.'
      );

      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Unable to reset password. The link may have expired.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-navy-50 p-2.5">
              <ShieldCheck className="h-6 w-6 text-navy-800" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-950">Phronesis</p>
              <p className="text-xs text-slate-500">Knowledge with Purpose.</p>
            </div>
          </div>

          <h1 className="text-xl font-bold text-navy-950">
            {isVerify
              ? 'Email Verification'
              : isReset
                ? 'Set New Password'
                : 'Reset Your Password'}
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            {isVerify
              ? 'We are verifying your email address.'
              : isReset
                ? 'Enter your new password below.'
                : 'Enter your registered email address to receive a password reset link.'}
          </p>

          {submitting && isVerify && (
            <div className="mt-4 text-sm text-slate-600">
              Verifying your email...
            </div>
          )}

          {statusMsg && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              {statusMsg}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {error}
            </div>
          )}

          {!isVerify && !isReset && (
            <form onSubmit={handleForgot} className="mt-5 space-y-4">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          )}

          {isReset && token && (
            <form onSubmit={handleReset} className="mt-5 space-y-4">
              <input
                required
                minLength={8}
                maxLength={128}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New password"
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
              />

              <input
                required
                minLength={8}
                maxLength={128}
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-navy-600 focus:outline-none"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}

          {isReset && !token && (
            <p className="mt-4 text-sm text-red-600">
              A valid reset link is required to change your password.
            </p>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4 text-center">
            <Link
              to="/login"
              className="text-sm font-semibold text-navy-800 hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

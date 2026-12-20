
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '../services/apiClient';

export default function EmailVerificationPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    let active = true;

    const verifyEmail = async () => {
      const token = searchParams.get('token');

      if (!token) {
        setStatus('error');
        setMessage('Verification token is missing. Please request a new email.');
        return;
      }

      try {
        const response = await apiClient.post('/auth/verify-email', {
          token,
        });

        if (active) {
          setStatus('success');
          setMessage(
            response.data?.message || 'Your email has been verified successfully.'
          );
        }
      } catch (error) {
        if (active) {
          setStatus('error');
          setMessage(
            error.response?.data?.error?.message ||
            error.response?.data?.message ||
            'This verification link is invalid or expired. Please request a new one.'
          );
        }
      }
    };

    verifyEmail();

    return () => {
      active = false;
    };
  }, [searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
        <h1 className="mb-3 text-2xl font-bold text-slate-900">
          Email Verification
        </h1>

        <div className="mb-4 text-4xl">
          {status === 'loading' && '⏳'}
          {status === 'success' && '✅'}
          {status === 'error' && '❌'}
        </div>

        <p className="mb-6 text-slate-600">{message}</p>

        {status === 'loading' && (
          <p className="text-sm text-slate-400">Please wait...</p>
        )}

        {status === 'success' && (
          <Link
            to="/login"
            className="inline-block rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800"
          >
            Go to Login
          </Link>
        )}

        {status === 'error' && (
          <Link
            to="/login"
            className="inline-block rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800"
          >
            Go to Login
          </Link>
        )}
      </div>
    </div>
  );
}

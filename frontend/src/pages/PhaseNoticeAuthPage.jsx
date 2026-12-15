import { Link } from 'react-router-dom';
import { ArrowLeft, Database, ShieldAlert } from 'lucide-react';
import PublicLayout from '../layouts/PublicLayout';

const registrationFields = [
  'Full name',
  'Email address (any verified email — no college domain required)',
  'Password & confirm password',
  'College',
  'Department',
  'Course / programme',
  'Current semester',
];

export default function PhaseNoticeAuthPage({ mode }) {
  const isRegister = mode === 'register';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to landing page
        </Link>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                Phase 2 Activation Pending
              </span>
              <h1 className="text-xl font-bold text-slate-900">
                {isRegister ? 'Student Registration' : 'Student & Admin Sign In'}
              </h1>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <p>
                Authentication is intentionally backed by real MySQL 8.x, Prisma migrations, and
                Argon2/bcrypt hashing (no fake frontend logins). Configure your MySQL database name
                and credentials to unlock Phase 2 registration and login.
              </p>
            </div>
          </div>

          {isRegister ? (
            <div className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900">
                Planned Registration Fields (Phase 2):
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
                {registrationFields.map((field) => (
                  <li key={field}>{field}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-6 text-sm text-slate-600">
              <p>
                Phase 2 will enable email/password sign-in, HTTP-only cookie JWT sessions, email
                verification, forgot-password emails, and role-based dashboards.
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
            <Link
              to={isRegister ? '/login' : '/register'}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {isRegister ? 'Go to Login Notice' : 'Go to Registration Notice'}
            </Link>
            <Link
              to="/"
              className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

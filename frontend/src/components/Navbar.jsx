
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Menu, X } from 'lucide-react';

const navLinks = [
  { label: 'Features', href: '/#features' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'AI Assistant', href: '/#ai-assistant' },
  { label: 'Pricing', href: '/#pricing' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-800 text-white shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>

          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-navy-950">
              Phronesis
            </span>
            <span className="text-[10px] font-medium tracking-wide text-slate-500">
              Knowledge with Purpose
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-navy-800"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              pathname === '/login'
                ? 'bg-navy-50 text-navy-800'
                : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
            }`}
          >
            Log in
          </Link>

          <Link
            to="/register"
            className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-900"
          >
            Create Free Account
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {item.label}
              </a>
            ))}

            <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-center text-sm font-semibold text-slate-700"
              >
                Log in
              </Link>

              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-navy-800 px-4 py-2 text-center text-sm font-semibold text-white"
              >
                Create Free Account
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

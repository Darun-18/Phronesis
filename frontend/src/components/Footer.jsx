
import { BookOpen, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-800 text-white">
                <BookOpen className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-navy-950">
                Phronesis
              </span>
            </Link>

            <p className="mt-2 text-sm font-medium text-navy-800">
              Knowledge with Purpose.
            </p>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              An AI-powered academic learning platform to organize personal
              notes, discover shared college resources, and prepare smarter
              with intelligent study tools.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Private by default — publish only what you choose
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <a href="/#features" className="hover:text-navy-800">
                  Personal Notebook
                </a>
              </li>
              <li>
                <a href="/#how-it-works" className="hover:text-navy-800">
                  Shared Library
                </a>
              </li>
              <li>
                <a href="/#ai-assistant" className="hover:text-navy-800">
                  AI Study Assistant
                </a>
              </li>
              <li>
                <a href="/#pricing" className="hover:text-navy-800">
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Get Started
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/register" className="hover:text-navy-800">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-navy-800">
                  Sign In
                </Link>
              </li>
              <li>
                <a href="https://phronesislearn.online" className="hover:text-navy-800">
                  Official Website
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} Phronesis. All rights reserved.
          </p>
          <p>Knowledge with Purpose.</p>
        </div>
      </div>
    </footer>
  );
}

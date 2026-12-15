import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CreditCard,
  FolderTree,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  NotebookText,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    if (quickSearch.trim()) {
      navigate(`/library?q=${encodeURIComponent(quickSearch.trim())}`);
    }
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/notebook', label: 'My Notebook', icon: NotebookText },
    { to: '/folders', label: 'My Folders', icon: FolderTree },
    { to: '/upload', label: 'Upload Resource', icon: Upload },
    { to: '/library', label: 'Shared Library', icon: Globe },
    { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles },
    { to: '/flashcards', label: 'Flashcards', icon: Layers },
    { to: '/exam-prep', label: 'Exam Prep', icon: GraduationCap },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/subscription', label: 'Subscription', icon: CreditCard },
    { to: '/payments', label: 'Payment History', icon: Receipt },
    { to: '/profile', label: 'Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  if (['MODERATOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(user?.role)) {
    navItems.push({ to: '/moderation', label: 'Moderation', icon: ShieldAlert });
  }
  if (['COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(user?.role)) {
    navItems.push({ to: '/admin', label: 'Admin Console', icon: Shield });
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-800 text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-navy-950">Smart Notebook</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-500 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-navy-50 text-navy-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 rounded-xl bg-navy-50 p-3">
            <p className="text-xs font-semibold text-navy-900">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
            <p className="mt-1 inline-block rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-navy-800">
              {user?.role}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleSearch} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search shared library notes, subjects, colleges..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm focus:border-navy-600 focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/subscription"
              className="hidden items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-800 sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{user?.aiCredits ?? 0} Credits</span>
            </Link>
            <Link
              to="/upload"
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-navy-900"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Upload</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronRight,
  ClipboardList,
  CopyCheck,
  Database,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  PieChart,
  PlusCircle,
  Search,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { CivicFlowLogo } from './ui.jsx';

function DemoModeBanner() {
  const { isDemoMode } = useAuth();
  if (!isDemoMode) return null;

  return (
    <div className="border-b border-amber-200/80 bg-amber-50 px-4 py-1.5 text-xs text-amber-950">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
          <Database className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span>
            <strong>Demo Mode:</strong> Using local browser storage &amp; rule-based AI fallback.
            Connect Supabase in <code className="rounded bg-amber-100 px-1 font-mono text-[11px]">.env</code>{' '}
            for live cloud database.
          </span>
        </div>
        <Link
          to="/about"
          className="inline-flex items-center gap-1 font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
        >
          Privacy Architecture
          <ChevronRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkCls = ({ isActive }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-[#E8F5F1] text-[#0F766E] font-semibold'
        : 'text-slate-600 hover:bg-slate-100 hover:text-[#142B3B]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <DemoModeBanner />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="focus:outline-none">
          <CivicFlowLogo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkCls}>
            Home
          </NavLink>
          <NavLink to="/how-it-works" className={navLinkCls}>
            How It Works
          </NavLink>
          <NavLink to="/track" className={navLinkCls}>
            Track Complaint
          </NavLink>
          <NavLink to="/my-reports" className={navLinkCls}>
            My Receipts
          </NavLink>
          <NavLink to="/about" className={navLinkCls}>
            Privacy &amp; About
          </NavLink>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated && isAdmin ? (
            <>
              <Link to="/admin/dashboard" className="btn-primary py-2">
                Authority Console
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-secondary py-2"
                title={`Signed in as ${user?.email}`}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#142B3B]"
              >
                <Lock className="h-3.5 w-3.5" />
                Authority Sign In
              </Link>
              <Link to="/report" className="btn-teal py-2">
                Report an Issue
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden animate-fade-in">
          <div className="flex flex-col gap-1.5">
            <Link to="/" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-[#142B3B] hover:bg-slate-50">
              Home
            </Link>
            <Link to="/how-it-works" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-[#142B3B] hover:bg-slate-50">
              How It Works
            </Link>
            <Link to="/track" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-[#142B3B] hover:bg-slate-50">
              Track Complaint
            </Link>
            <Link to="/my-reports" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-[#142B3B] hover:bg-slate-50">
              My Receipts
            </Link>
            <Link to="/about" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-[#142B3B] hover:bg-slate-50">
              Privacy &amp; About
            </Link>
            <hr className="my-2 border-slate-200" />
            {isAuthenticated && isAdmin ? (
              <>
                <Link
                  to="/admin/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full"
                >
                  Authority Console
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="btn-secondary w-full"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary">
                  Authority Login
                </Link>
                <Link to="/report" onClick={() => setMobileOpen(false)} className="btn-teal">
                  Report Issue
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <CivicFlowLogo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
              CivicFlow is a privacy-first civic reporting platform. Citizens report local
              problems without creating accounts or sharing personal contact details.
            </p>
          </div>
          <div className="md:col-span-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B3B]">Citizen Tools</h4>
            <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/report" className="transition hover:text-[#0F766E]">
                  Report Anonymously
                </Link>
              </li>
              <li>
                <Link to="/track" className="transition hover:text-[#0F766E]">
                  Track Complaint
                </Link>
              </li>
              <li>
                <Link to="/my-reports" className="transition hover:text-[#0F766E]">
                  Device Receipt Vault
                </Link>
              </li>
            </ul>
          </div>
          <div className="md:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B3B]">Platform</h4>
            <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/how-it-works" className="transition hover:text-[#0F766E]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-[#0F766E]">
                  Privacy Architecture &amp; Limits
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition hover:text-[#0F766E]">
                  Authority Console Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} CivicFlow &bull; Privacy-First Civic Intelligence</span>
          <span>No Account Required &bull; EXIF Stripped &bull; Dual-Token Tracking</span>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <PublicNavbar />
      <main className="flex-1 animate-fade-in">{children}</main>
      <Footer />
    </div>
  );
}

const CITIZEN_SECTIONS = [
  {
    heading: 'Anonymous Reporting',
    items: [
      { to: '/report', label: 'Report a Problem', icon: PlusCircle },
      { to: '/track', label: 'Track with Access Code', icon: Search },
      { to: '/my-reports', label: 'Device Receipt Vault', icon: FileText },
    ],
  },
  {
    heading: 'Privacy & Guide',
    items: [
      { to: '/how-it-works', label: 'How It Works', icon: LayoutDashboard },
      { to: '/about', label: 'Privacy Shield & Limits', icon: Lock },
    ],
  },
];

const ADMIN_SECTIONS = [
  {
    heading: 'Operations',
    items: [
      { to: '/admin/dashboard', label: 'Operations Overview', icon: LayoutDashboard },
      { to: '/admin/complaints', label: 'All Complaints', icon: ClipboardList },
      { to: '/admin/manage', label: 'Triage Queue', icon: SlidersHorizontal },
    ],
  },
  {
    heading: 'Intelligence & Map',
    items: [
      { to: '/admin/duplicates', label: 'Duplicate Groups', icon: CopyCheck },
      { to: '/admin/map', label: 'Live Map View', icon: MapPin },
      { to: '/admin/analytics', label: 'Analytics & Reports', icon: PieChart },
    ],
  },
  {
    heading: 'Administration',
    items: [
      { to: '/admin/departments', label: 'Departments', icon: Building2 },
      { to: '/admin/settings', label: 'Settings & Profile', icon: Settings },
    ],
  },
];

export function PortalLayout({ children, role = 'citizen' }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const sections = role === 'admin' ? ADMIN_SECTIONS : CITIZEN_SECTIONS;

  const activeLabel =
    sections
      .flatMap((s) => s.items)
      .find((item) => location.pathname.startsWith(item.to))?.label ||
    (role === 'admin' ? 'Authority Console' : 'Anonymous Citizen Tools');

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = (user?.full_name || 'A')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoModeBanner />
      <div className="flex min-h-screen">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#142B3B]/50 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#142B3B] text-slate-200 transition-transform duration-200 lg:static lg:w-64 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
            <Link to="/" onClick={() => setSidebarOpen(false)}>
              <CivicFlowLogo dark={true} />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="px-4 pt-4">
            <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#99d7c5]">
                {role === 'admin' ? 'Municipal Operations' : 'Privacy-First Guest Mode'}
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-200">
                {role === 'admin'
                  ? user?.ward_locality || 'CivicFlow Authority'
                  : 'No Account • Zero PII'}
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
            {sections.map((section) => (
              <div key={section.heading}>
                <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {section.heading}
                </p>
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                            isActive
                              ? 'bg-[#0F766E] text-white shadow-sm'
                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {role === 'admin' ? (
            <div className="border-t border-white/10 p-4">
              <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F766E]/30 font-display text-xs font-bold text-[#E8F5F1] ring-1 ring-[#0F766E]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
                  <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="border-t border-white/10 p-4 text-[11px] text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-[#E8F5F1]">
                <Lock className="h-3.5 w-3.5 text-[#5ebca3]" />
                Identity Protected
              </div>
              <p className="mt-1 leading-relaxed text-slate-400">
                Reports are submitted without an account. Keep your Tracking ID &amp; Access Code
                safe.
              </p>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden font-medium text-slate-400 sm:inline">
                  {role === 'admin' ? 'CivicFlow Authority' : 'CivicFlow Anonymous'}
                </span>
                <ChevronRight className="hidden h-4 w-4 text-slate-300 sm:inline" />
                <span className="font-display font-bold text-[#142B3B]">{activeLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                to="/"
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#142B3B] sm:inline-flex"
              >
                Public Home
                <ExternalLink className="h-3 w-3" />
              </Link>
              <span className="hidden rounded-full border border-[#0F766E]/25 bg-[#E8F5F1] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0F766E] md:inline-flex">
                {role === 'admin' ? 'Authority' : 'Guest • No PII'}
              </span>
              {role === 'citizen' ? (
                <Link to="/report" className="btn-teal px-3.5 py-2 text-xs">
                  <PlusCircle className="h-3.5 w-3.5" />
                  Report a Problem
                </Link>
              ) : (
                <Link to="/admin/map" className="btn-primary px-3.5 py-2 text-xs">
                  <MapPin className="h-3.5 w-3.5" />
                  Live Map
                </Link>
              )}
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8 animate-fade-in">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

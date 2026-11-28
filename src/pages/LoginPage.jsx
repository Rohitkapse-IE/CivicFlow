import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/Layout.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login, isDemoMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Please enter your authority email address.');
      return;
    }
    if (!isDemoMode && !password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await login(email, password);
      if (fromPath && fromPath.startsWith('/admin')) {
        navigate(fromPath, { replace: true });
      } else {
        navigate(profile?.role === 'admin' ? '/admin/dashboard' : '/', { replace: true });
      }
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Verify your authority credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoAdmin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await login('admin@demo.local', 'demo-local-only');
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err?.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="saas-card grid overflow-hidden lg:grid-cols-12">
          <div className="flex flex-col justify-between bg-[#142B3B] p-8 text-white lg:col-span-5 lg:p-10">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-[#E8F5F1]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#5ebca3]" />
                Municipal Authority Portal
              </div>
              <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">
                Authority Operations Sign In
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Sign in with an administrator account to triage anonymous complaints, manage
                duplicate clusters, assign departments, and review city analytics.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ebca3]" />
                <span>Citizens do NOT need an account to report or track issues</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ebca3]" />
                <span>Complainant identities are never exposed in admin views</span>
              </div>
            </div>
          </div>

          <div className="p-8 lg:col-span-7 lg:p-10">
            <h2 className="font-display text-xl font-bold text-[#142B3B]">
              Sign In as Municipal Authority
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Are you a resident reporting a problem?{' '}
              <Link to="/report" className="font-semibold text-[#0F766E] hover:underline">
                Report anonymously without signing in &rarr;
              </Link>
            </p>

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-[#142B3B]">
                  Authority Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@city.gov"
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#142B3B]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isDemoMode ? 'Optional in Demo Mode' : 'Enter your password'}
                    className="input-field pl-10 pr-10"
                    required={!isDemoMode}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2.5 rounded p-1 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? 'Signing in...' : 'Sign In to Authority Console'}
              </button>
            </form>

            {isDemoMode && (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
                <p className="text-xs font-bold text-amber-950">
                  Demo Mode Preview Account
                </p>
                <p className="mt-1 text-[11px] text-amber-800">
                  Test the Municipal Authority Dashboard in Demo Mode without configuring Supabase:
                </p>
                <button
                  type="button"
                  onClick={quickDemoAdmin}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#142B3B] shadow-sm transition hover:border-[#0F766E] hover:bg-[#E8F5F1]"
                >
                  <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
                  Demo Admin Sign In (admin@demo.local)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

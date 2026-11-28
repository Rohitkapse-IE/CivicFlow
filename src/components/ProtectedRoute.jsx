import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, allowedRoles = ['admin'] }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-6 shadow-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#E8F5F1] border-t-[#0F766E]" />
          <p className="text-sm font-semibold text-[#142B3B]">Verifying authority session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-100">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold text-[#142B3B]">Access Restricted</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Your signed-in role (<span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#142B3B]">{user.role}</span>) does not have authorization to view this authority console.
          </p>
          <div className="mt-6 flex justify-center">
            <Link to="/" className="btn-primary">
              <ArrowLeft className="h-4 w-4" />
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

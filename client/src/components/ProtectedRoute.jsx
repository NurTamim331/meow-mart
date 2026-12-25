import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center font-mono text-xs uppercase tracking-widest text-zinc-500">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-500/30 bg-[#1A1014] p-8">
          <span className="inline-block rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
            403 · Restricted
          </span>
          <h2 className="mt-3 text-xl font-bold text-[#F5F5F4]">Admin Access Required</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Signed in as <strong className="text-[#F5F5F4]">{user.email}</strong> ({user.role}).
            Switch to the Store Admin account to manage inventory, demand analytics, and timed deals.
          </p>
        </div>
      </div>
    );
  }

  return children;
}

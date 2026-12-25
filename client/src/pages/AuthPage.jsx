import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ADMIN_PASSWORD = import.meta.env.VITE_DEMO_ADMIN_PASSWORD || '';
const DEMO_CUSTOMER_PASSWORD = import.meta.env.VITE_DEMO_CUSTOMER_PASSWORD || '';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = isRegister
        ? await register({
            name,
            email,
            password,
            phone: phone || undefined,
            default_shipping_address: address || undefined,
          })
        : await login(email, password);

      const fallback = user.role === 'admin' ? '/admin/products' : '/';
      navigate(location.state?.from || fallback, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(
      demoPassword
        ? ''
        : 'Demo password is not set in client/.env. Enter the password from server/.env or seed output.',
    );
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-110px)] max-w-[1400px] items-stretch px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-8">
      {/* Left Obsidian Editorial Panel */}
      <div className="hidden flex-col justify-between rounded-2xl border border-[#262A33] bg-[#16181D] p-10 lg:col-span-6 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="rounded bg-[#B6F500] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0E0F12]">
            Lab Access
          </span>
          <span className="font-mono text-xs text-zinc-400">Meow Mart · V1</span>
        </div>

        <div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#F5F5F4]">
            Track every dip.
            <br />
            <span className="text-[#B6F500]">Buy at the floor.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
            Sign in to save your persistent cart, set custom target-price reminders, inspect
            30-day hardware price telemetry, and chat live with Store Support.
          </p>

          <div className="mt-8 space-y-3 font-mono text-xs text-zinc-300">
            {[
              '30-day verified lowest price history per product',
              'Two-sided target-price alerts & Admin demand analytics',
              'Role-guarded JWT auth (Customer & Store Admin)',
            ].map((line) => (
              <div key={line} className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-[#B6F500]" />
                <span>{line}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="font-mono text-[11px] text-zinc-500">
          GED 1005 Full-Stack E-Commerce · Desk &amp; Tech Gear
        </p>
      </div>

      {/* Right Auth Form Card */}
      <div className="flex items-center justify-center lg:col-span-6">
        <div className="w-full max-w-md rounded-2xl border border-[#262A33] bg-[#16181D] p-7">
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-[#262A33] bg-[#0E0F12] p-1 font-mono text-xs">
            <Link
              to="/login"
              className={`rounded-lg py-2 text-center font-semibold transition ${
                !isRegister ? 'bg-[#1D2026] text-[#B6F500]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className={`rounded-lg py-2 text-center font-semibold transition ${
                isRegister ? 'bg-[#1D2026] text-[#B6F500]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Join Lab
            </Link>
          </div>

          <h2 className="text-2xl font-bold text-[#F5F5F4]">
            {isRegister ? 'Create Customer Account' : 'Welcome back'}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {isRegister
              ? 'Register as a customer to start tracking desk gear.'
              : 'Authenticate as a Customer or Store Admin.'}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-[#261217] px-4 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isRegister && (
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Taylor"
                  className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Password
              </label>
              <input
                type="password"
                required
                minLength={isRegister ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'Minimum 6 characters' : 'Your password'}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            {isRegister && (
              <>
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    Phone <span className="text-zinc-600">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1-555-0199"
                    className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    Default Shipping Address <span className="text-zinc-600">(optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, apt, city, ZIP"
                    className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-xl bg-[#B6F500] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0E0F12] transition hover:bg-[#C8FF1A] disabled:opacity-60"
            >
              {submitting ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          {!isRegister && (
            <div className="mt-6 rounded-xl border border-[#262A33] bg-[#0E0F12] p-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                1-Click Demo Accounts
              </p>
              <div className="mt-2.5 grid gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin@desktech.store', DEMO_ADMIN_PASSWORD)}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-[#B6F500]/30 bg-[#B6F500]/5 px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-[#B6F500]/10"
                >
                  <span>
                    <strong className="block font-mono text-[11px] uppercase text-[#B6F500]">
                      Store Admin
                    </strong>
                    admin@desktech.store
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#B6F500]">FILL</span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('alex@example.com', DEMO_CUSTOMER_PASSWORD)}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-[#262A33] bg-[#16181D] px-3 py-2 text-left text-xs text-zinc-200 transition hover:border-[#3A4150]"
                >
                  <span>
                    <strong className="block font-mono text-[11px] uppercase text-[#F5F5F4]">
                      Customer (Alex)
                    </strong>
                    alex@example.com
                  </span>
                  <span className="font-mono text-[10px] font-bold text-zinc-400">FILL</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

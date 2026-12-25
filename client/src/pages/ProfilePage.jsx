import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress(user.default_shipping_address || '');
    }
  }, [user]);

  const initials = (user?.name || 'MM')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      await updateProfile({
        name,
        phone,
        default_shipping_address: address,
      });
      setStatus({ type: 'ok', message: 'Profile saved to SQLite.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F5F5F4] sm:text-3xl">
            Account &amp; Shipping Profile
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Keep your default shipping details ready for fast checkout.
          </p>
        </div>
        <span
          className={`rounded px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
            user?.role === 'admin'
              ? 'bg-[#B6F500] text-[#0E0F12]'
              : 'border border-[#262A33] bg-[#16181D] text-zinc-200'
          }`}
        >
          {user?.role}
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-6 md:col-span-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#B6F500]/40 bg-[#B6F500]/10 font-mono text-lg font-bold text-[#B6F500]">
            {initials}
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#F5F5F4]">{user?.name}</h2>
          <p className="mt-0.5 break-all font-mono text-xs text-zinc-400">{user?.email}</p>

          <div className="mt-6 rounded-xl border border-[#262A33] bg-[#0E0F12] p-3 font-mono text-[11px] text-zinc-400">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">Account ID</span>
            <span className="text-[#F5F5F4]">#{String(user?.id || 0).padStart(4, '0')}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-6 md:col-span-8">
          <h2 className="text-base font-bold text-[#F5F5F4]">Personal Details</h2>

          {status.message && (
            <div
              className={`mt-4 rounded-xl border px-4 py-2.5 text-sm ${
                status.type === 'ok'
                  ? 'border-[#B6F500]/40 bg-[#B6F500]/10 text-[#B6F500]'
                  : 'border-rose-500/40 bg-[#261217] text-rose-200'
              }`}
            >
              {status.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1-555-0142"
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Default Shipping Address
              </label>
              <textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, apartment, city, state, ZIP"
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#F5F5F4] placeholder-zinc-600 focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="font-mono text-[11px] text-zinc-500">Email is immutable in V1.</span>
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-xl bg-[#B6F500] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0E0F12] transition hover:bg-[#C8FF1A] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

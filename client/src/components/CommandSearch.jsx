import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { formatPrice } from '../lib/pricing.js';

export default function CommandSearch({ open, onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        params.set('sort', 'price_asc');
        const data = await apiRequest(`/api/products?${params.toString()}`, {
          signal: controller.signal,
        });
        setResults((data.products || []).slice(0, 7));
      } catch {
        // Ignore abort/transient errors inside quick palette
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  if (!open) return null;

  function handleSelect(productId) {
    onClose();
    navigate(`/products/${productId}`);
  }

  function handleSubmit(e) {
    e.preventDefault();
    onClose();
    const q = query.trim();
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0E0F12]/80 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick product search"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#262A33] bg-[#16181D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="flex items-center gap-3 border-b border-[#262A33] px-4 py-3">
          <svg
            className="h-4 w-4 shrink-0 text-[#B6F500]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keyboards, monitors, mice, audio..."
            className="min-w-0 flex-1 bg-transparent text-sm text-[#F5F5F4] placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-[#262A33] bg-[#0E0F12] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-white"
          >
            ESC
          </button>
        </form>

        <div className="max-h-96 overflow-y-auto p-2">
          {loading && results.length === 0 ? (
            <p className="px-3 py-6 text-center font-mono text-xs text-zinc-500">Scanning catalog...</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-zinc-500">
              No matching gear for &ldquo;{query}&rdquo;
            </p>
          ) : (
            <ul className="space-y-1">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(p.id)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#1D2026]"
                  >
                    <img
                      src={p.image_url}
                      alt={p.title}
                      onError={(e) => {
                        e.currentTarget.src = `https://placehold.co/96x72/1d2026/a1a1aa.png?text=${encodeURIComponent(p.category)}`;
                      }}
                      className="h-10 w-12 shrink-0 rounded-lg bg-[#F5F5F4] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#F5F5F4]">{p.title}</p>
                      <p className="font-mono text-[11px] uppercase tracking-wide text-zinc-500">
                        {p.category} · ★ {p.rating.toFixed(1)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`font-mono text-sm font-semibold ${
                          p.deal_active || p.is_lowest_30d ? 'text-[#B6F500]' : 'text-[#F5F5F4]'
                        }`}
                      >
                        {formatPrice(p.effective_price)}
                      </span>
                      {p.deal_active && (
                        <span className="block font-mono text-[10px] text-zinc-500 line-through">
                          {formatPrice(p.price)}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#262A33] bg-[#0E0F12]/60 px-4 py-2 font-mono text-[10px] text-zinc-500">
          <span>ENTER to filter full catalog</span>
          <span>Click any item to inspect 30d history</span>
        </div>
      </div>
    </div>
  );
}

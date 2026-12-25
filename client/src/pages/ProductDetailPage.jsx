import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';
import { formatCountdown, formatDateTime, formatPrice, formatShortDate } from '../lib/pricing.js';

function PriceHistoryChart({ history, regularPrice, lowestPrice30d }) {
  if (!history.length) {
    return (
      <p className="py-8 text-center font-mono text-xs text-zinc-500">
        No price history recorded in the past 30 days.
      </p>
    );
  }

  const values = history.map((h) => Number(h.recorded_price));
  const minVal = Math.min(...values, lowestPrice30d);
  const maxVal = Math.max(...values, regularPrice);
  const pad = Math.max((maxVal - minVal) * 0.18, 5);
  const chartMin = Math.max(0, minVal - pad);
  const chartMax = maxVal + pad;
  const span = chartMax - chartMin || 1;

  const width = 920;
  const height = 220;
  const padX = 24;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = history.map((h, i) => {
    const x =
      history.length === 1
        ? width / 2
        : padX + (i / (history.length - 1)) * innerW;
    const y = padY + (1 - (Number(h.recorded_price) - chartMin) / span) * innerH;
    return { x, y, price: Number(h.recorded_price), type: h.price_type, date: h.recorded_at, id: h.id };
  });

  // Build crisp step line path
  let linePath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    linePath += ` L ${points[i].x} ${points[i - 1].y} L ${points[i].x} ${points[i].y}`;
  }
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`;
  const lowY = padY + (1 - (lowestPrice30d - chartMin) / span) * innerH;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[560px] w-full h-56" aria-label="30-day price history chart">
        <defs>
          <linearGradient id="limeArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B6F500" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#B6F500" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0.2, 0.5, 0.8].map((t) => (
          <line
            key={t}
            x1={padX}
            y1={padY + t * innerH}
            x2={width - padX}
            y2={padY + t * innerH}
            stroke="#262A33"
            strokeDasharray="4 4"
          />
        ))}

        {/* 30d Low dashed baseline */}
        <line
          x1={padX}
          y1={lowY}
          x2={width - padX}
          y2={lowY}
          stroke="#B6F500"
          strokeOpacity="0.35"
          strokeDasharray="6 4"
        />

        {/* Area & step line */}
        <path d={areaPath} fill="url(#limeArea)" />
        <path d={linePath} fill="none" stroke="#B6F500" strokeWidth="2.5" strokeLinejoin="round" />

        {/* Data nodes */}
        {points.map((pt) => {
          const isLow = pt.price <= lowestPrice30d;
          return (
            <g key={pt.id}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isLow ? 6 : 4.5}
                fill={isLow ? '#B6F500' : pt.type === 'special' ? '#F5F5F4' : '#16181D'}
                stroke={isLow ? '#0E0F12' : '#B6F500'}
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2 font-mono text-[11px] text-zinc-500">
        {points.map((pt) => (
          <span
            key={pt.id}
            className={pt.price <= lowestPrice30d ? 'font-semibold text-[#B6F500]' : ''}
          >
            {formatShortDate(pt.date)} · {formatPrice(pt.price)}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest(`/api/products/${id}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] px-4 py-20 text-center font-mono text-xs uppercase tracking-widest text-zinc-500">
        Loading hardware telemetry...
      </div>
    );
  }

  if (error || !data?.product) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-500/30 bg-[#1A1014] p-8">
          <h1 className="text-xl font-bold text-[#F5F5F4]">Product Not Found</h1>
          <p className="mt-2 text-sm text-zinc-400">{error || 'This product may have been removed.'}</p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-lg bg-[#1D2026] px-4 py-2 font-mono text-xs font-semibold text-[#F5F5F4] ring-1 ring-[#262A33] hover:border-[#B6F500]"
          >
            ← Back to Lab
          </Link>
        </div>
      </div>
    );
  }

  const { product, price_history: history = [], my_alert: myAlert } = data;
  const countdown = product.deal_active ? formatCountdown(product.special_price_ends_at) : null;
  const historyPrices = history.map((h) => Number(h.recorded_price));
  const high30d = historyPrices.length ? Math.max(...historyPrices, product.price) : product.price;
  const avg30d = historyPrices.length
    ? historyPrices.reduce((s, v) => s + v, 0) / historyPrices.length
    : product.effective_price;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 font-mono text-xs text-zinc-500">
          <Link to="/" className="transition hover:text-[#B6F500]">
            ← Bento Drops
          </Link>
          <span>/</span>
          <span>{product.category}</span>
          <span>/</span>
          <span className="max-w-[240px] truncate text-zinc-300">{product.title}</span>
        </div>

        {isAdmin && (
          <Link
            to="/admin/products"
            className="rounded-lg border border-[#B6F500]/40 bg-[#B6F500]/10 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#B6F500] hover:bg-[#B6F500]/20"
          >
            Edit in Admin Lab →
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Image Showcase */}
        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-4 lg:col-span-6">
          <div className="overflow-hidden rounded-xl bg-[#F5F5F4]">
            <img
              src={product.image_url}
              alt={product.title}
              onError={(e) => {
                e.currentTarget.src = `https://placehold.co/640x480/1d2026/a1a1aa.png?text=${encodeURIComponent(product.category)}`;
              }}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
            <span>SKU #{String(product.id).padStart(4, '0')}</span>
            <span>{product.stock > 0 ? `${product.stock} UNITS IN STOCK` : 'OUT OF STOCK'}</span>
          </div>
        </div>

        {/* Info & Telemetry Box */}
        <div className="flex flex-col gap-5 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-[#262A33] bg-[#16181D] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                {product.category}
              </span>
              {product.deal_active && (
                <span className="rounded bg-[#B6F500] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0E0F12]">
                  Timed Deal · {countdown}
                </span>
              )}
              {product.is_lowest_30d && (
                <span className="rounded border border-[#B6F500]/40 bg-[#B6F500]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B6F500]">
                  30d Low Verified
                </span>
              )}
              {product.stock === 0 && (
                <span className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  Out of Stock
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#F5F5F4] sm:text-3xl">
              {product.title}
            </h1>

            <div className="mt-2 flex items-center gap-4 font-mono text-xs text-zinc-400">
              <span className="font-semibold text-[#B6F500]">★ {product.rating.toFixed(1)}</span>
              <span>
                {product.stock > 0 ? `${product.stock} available` : 'Restock pending'}
              </span>
              {product.is_active === 0 && (
                <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-300">
                  Hidden (Inactive)
                </span>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-zinc-400">{product.description}</p>
          </div>

          {/* Pricing Telemetry Card */}
          <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span
                className={`font-mono text-4xl font-bold ${
                  product.deal_active || product.is_lowest_30d ? 'text-[#B6F500]' : 'text-[#F5F5F4]'
                }`}
              >
                {formatPrice(product.effective_price)}
              </span>
              {product.deal_active && (
                <span className="font-mono text-base text-zinc-500 line-through">
                  {formatPrice(product.price)}
                </span>
              )}
            </div>

            {product.deal_active && (
              <p className="mt-1 font-mono text-[11px] text-zinc-400">
                Deal expires {formatDateTime(product.special_price_ends_at)}
              </p>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#262A33] bg-[#0E0F12] px-3 py-2.5">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  30d High
                </span>
                <span className="mt-0.5 block font-mono text-sm font-bold text-[#F5F5F4]">
                  {formatPrice(high30d)}
                </span>
              </div>
              <div className="rounded-xl border border-[#262A33] bg-[#0E0F12] px-3 py-2.5">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  30d Avg
                </span>
                <span className="mt-0.5 block font-mono text-sm font-bold text-[#F5F5F4]">
                  {formatPrice(avg30d)}
                </span>
              </div>
              <div className="rounded-xl border border-[#B6F500]/30 bg-[#B6F500]/5 px-3 py-2.5">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[#B6F500]/80">
                  30d Low
                </span>
                <span className="mt-0.5 block font-mono text-sm font-bold text-[#B6F500]">
                  {formatPrice(product.lowest_price_30d)}
                </span>
              </div>
            </div>

            {myAlert && (
              <div className="mt-4 rounded-xl border border-[#B6F500]/35 bg-[#B6F500]/10 px-4 py-3 font-mono text-xs text-[#F5F5F4]">
                <span className="font-bold text-[#B6F500]">ACTIVE ALERT: </span>
                {myAlert.target_price ? `Target ${formatPrice(myAlert.target_price)}` : 'Tracking 30d lows'}
                {myAlert.notify_on_30d_low ? ' · Notify on 30d Low' : ''}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled
                className="flex-1 cursor-not-allowed rounded-xl bg-[#1D2026] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wide text-zinc-500 ring-1 ring-[#262A33]"
              >
                {product.stock === 0 ? 'Out of Stock' : 'Add to Cart · Next Feature'}
              </button>
              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded-xl border border-[#262A33] bg-[#0E0F12] px-4 py-3 font-mono text-xs font-semibold uppercase tracking-wide text-zinc-500"
              >
                Alert Editor · Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 30-Day Price History Chart & Ledger */}
      <section className="mt-8 rounded-2xl border border-[#262A33] bg-[#16181D] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#F5F5F4]">30-Day Price Telemetry</h2>
            <p className="font-mono text-[11px] text-zinc-500">
              Live records from SQLite price_history
            </p>
          </div>
          <span className="rounded border border-[#262A33] bg-[#0E0F12] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
            {history.length} data point{history.length === 1 ? '' : 's'}
          </span>
        </div>

        <PriceHistoryChart
          history={history}
          regularPrice={product.price}
          lowestPrice30d={product.lowest_price_30d}
        />

        {history.length > 0 && (
          <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {history.map((entry) => {
              const price = Number(entry.recorded_price);
              const isLow = price <= product.lowest_price_30d;
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl border border-[#262A33] bg-[#0E0F12] px-3.5 py-2.5"
                >
                  <div>
                    <span className="block font-mono text-[11px] text-zinc-400">
                      {formatShortDate(entry.recorded_at)}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      {entry.price_type}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold ${
                      isLow ? 'text-[#B6F500]' : 'text-[#F5F5F4]'
                    }`}
                  >
                    {formatPrice(price)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

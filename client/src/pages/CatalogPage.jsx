import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { formatCountdown, formatPrice } from '../lib/pricing.js';

function ProductThumb({ src, alt, category, className = '' }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.src = `https://placehold.co/640x480/1d2026/a1a1aa.png?text=${encodeURIComponent(category || 'Gear')}`;
      }}
      className={className}
    />
  );
}

function BentoHeroCard({ product }) {
  const savingsPct =
    product.deal_active && product.price > 0
      ? Math.round(((product.price - product.effective_price) / product.price) * 100)
      : 0;
  const countdown = product.deal_active ? formatCountdown(product.special_price_ends_at) : null;

  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-col justify-between rounded-2xl border border-[#262A33] bg-[#16181D] p-5 transition hover:border-[#B6F500]/50 lg:col-span-7"
    >
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {product.is_lowest_30d && (
              <span className="rounded bg-[#B6F500] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0E0F12]">
                30d Low
              </span>
            )}
            <span className="rounded border border-[#262A33] bg-[#1D2026] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
              {product.category}
            </span>
          </div>
          {countdown && (
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#B6F500]">
              Timed Deal · {countdown}
            </span>
          )}
        </div>

        <div className="overflow-hidden rounded-xl bg-[#F5F5F4]">
          <ProductThumb
            src={product.image_url}
            alt={product.title}
            category={product.category}
            className="aspect-[16/9] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold tracking-tight text-[#F5F5F4] transition group-hover:text-[#B6F500] sm:text-2xl">
            {product.title}
          </h2>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
            {product.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span className="text-zinc-500">
              LIST: <span className="text-zinc-200">{formatPrice(product.price)}</span>
            </span>
            <span className="text-zinc-500">
              30D LOW: <span className="text-[#B6F500]">{formatPrice(product.lowest_price_30d)}</span>
            </span>
            <span className="text-zinc-500">
              RATING: <span className="text-zinc-200">★ {product.rating.toFixed(1)}</span>
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#B6F500]">
              {formatPrice(product.effective_price)}
            </span>
            {product.deal_active && (
              <span className="font-mono text-xs text-zinc-500 line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-[#262A33] bg-[#1D2026] px-3 py-1.5 font-mono text-[11px] font-semibold text-zinc-200">
              {savingsPct > 0 ? `-${savingsPct}% OFF` : 'History'}
            </span>
            <span className="rounded-lg bg-[#B6F500] px-4 py-1.5 font-mono text-[11px] font-bold text-[#0E0F12] transition group-hover:bg-[#C8FF1A]">
              Inspect Drop →
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function BentoSideCard({ product }) {
  const savings = product.deal_active ? Math.max(0, product.price - product.effective_price) : 0;

  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-1 flex-col justify-between rounded-2xl border border-[#262A33] bg-[#16181D] p-5 transition hover:border-[#B6F500]/50 sm:flex-row sm:items-center sm:gap-5"
    >
      <div className="mb-4 shrink-0 overflow-hidden rounded-xl bg-[#F5F5F4] sm:mb-0 sm:w-44">
        <ProductThumb
          src={product.image_url}
          alt={product.title}
          category={product.category}
          className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
            <span
              className={`rounded px-1.5 py-0.5 font-bold ${
                product.deal_active
                  ? 'bg-[#B6F500] text-[#0E0F12]'
                  : 'border border-[#262A33] bg-[#1D2026] text-zinc-300'
              }`}
            >
              {product.deal_active ? 'Flash Deal' : product.is_lowest_30d ? '30d Low' : product.category}
            </span>
            {savings > 0 && <span className="text-zinc-400">Save {formatPrice(savings)}</span>}
          </div>

          <h3 className="mt-2 line-clamp-2 text-lg font-bold leading-snug text-[#F5F5F4] transition group-hover:text-[#B6F500]">
            {product.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{product.description}</p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-[#F5F5F4]">
              {formatPrice(product.effective_price)}
            </span>
            {product.deal_active && (
              <span className="font-mono text-xs text-zinc-500 line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </div>
          <span className="shrink-0 rounded-lg bg-[#B6F500] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#0E0F12] transition group-hover:bg-[#C8FF1A]">
            View
          </span>
        </div>
      </div>
    </Link>
  );
}

function BentoWideBanner({ product }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-col gap-4 rounded-2xl border border-[#262A33] bg-[#16181D] p-4 transition hover:border-[#B6F500]/50 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F5F5F4]">
          <ProductThumb
            src={product.image_url}
            alt={product.title}
            category={product.category}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-bold text-[#F5F5F4] transition group-hover:text-[#B6F500]">
              {product.title}
            </span>
            <span className="rounded border border-[#262A33] bg-[#1D2026] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              {product.category}
            </span>
          </div>
          <p className="mt-0.5 line-clamp-1 text-xs text-zinc-400">{product.description}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
        <span className="font-mono text-lg font-bold text-[#F5F5F4]">
          {formatPrice(product.effective_price)}
        </span>
        <span className="rounded-lg border border-[#262A33] bg-[#1D2026] px-3 py-1.5 font-mono text-[11px] font-medium text-zinc-300">
          30d Low {formatPrice(product.lowest_price_30d)}
        </span>
        <span className="rounded-lg bg-[#B6F500] px-4 py-1.5 font-mono text-[11px] font-bold text-[#0E0F12] transition group-hover:bg-[#C8FF1A]">
          Inspect
        </span>
      </div>
    </Link>
  );
}

function LabProductCard({ product }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-col rounded-2xl border border-[#262A33] bg-[#16181D] p-3.5 transition hover:border-[#3A4150]"
    >
      <div className="relative overflow-hidden rounded-xl bg-[#F5F5F4]">
        <ProductThumb
          src={product.image_url}
          alt={product.title}
          category={product.category}
          className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {product.stock === 0 ? (
            <span className="rounded bg-[#0E0F12]/90 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300 ring-1 ring-rose-500/40">
              Out of Stock
            </span>
          ) : product.deal_active ? (
            <span className="rounded bg-[#B6F500] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0E0F12]">
              Deal
            </span>
          ) : product.is_lowest_30d ? (
            <span className="rounded bg-[#0E0F12]/85 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B6F500] ring-1 ring-[#B6F500]/40">
              30d Low
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          <span className="truncate">{product.category}</span>
          <span className="shrink-0">★ {product.rating.toFixed(1)}</span>
        </div>

        <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-[#F5F5F4] transition group-hover:text-[#B6F500]">
          {product.title}
        </h3>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-mono text-base font-bold ${
                product.deal_active ? 'text-[#B6F500]' : 'text-[#F5F5F4]'
              }`}
            >
              {formatPrice(product.effective_price)}
            </span>
            {product.deal_active && (
              <span className="font-mono text-[11px] text-zinc-500 line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="rounded-lg border border-[#262A33] bg-[#1D2026] px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-300">
              {product.stock === 0 ? 'Notify' : 'Track'}
            </span>
            {product.stock > 0 && (
              <span className="rounded-lg bg-[#F5F5F4] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0E0F12] transition group-hover:bg-[#B6F500]">
                View
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allCatalog, setAllCatalog] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || 'all');
  const [dealsOnly, setDealsOnly] = useState(() => searchParams.get('deals') === '1');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState('newest');

  // Sync URL query params (from Navbar links / CommandSearch)
  useEffect(() => {
    const paramQ = searchParams.get('q');
    const paramCat = searchParams.get('category');
    const paramDeals = searchParams.get('deals');
    if (paramQ !== null) setSearch(paramQ);
    if (paramCat !== null) setCategory(paramCat || 'all');
    if (paramDeals === '1') setDealsOnly(true);
    else if (paramDeals === null && searchParams.toString() === '') {
      // Navigating back to clean "/"
      setSearch('');
      setCategory('all');
      setDealsOnly(false);
    }
  }, [searchParams]);

  // Fetch full unfiltered catalog once for live ticker + hero counts
  useEffect(() => {
    apiRequest('/api/products')
      .then((data) => {
        setAllCatalog(data.products || []);
        setCategories(data.categories || []);
      })
      .catch(() => {});
  }, []);

  // Fetch filtered products
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (category !== 'all') params.set('category', category);
      if (maxPrice !== '') params.set('maxPrice', maxPrice);
      if (minRating !== '') params.set('minRating', minRating);
      if (sort) params.set('sort', sort);

      try {
        const data = await apiRequest(`/api/products?${params.toString()}`, {
          signal: controller.signal,
        });
        let list = data.products || [];
        if (dealsOnly) {
          list = list.filter((p) => p.deal_active || p.is_lowest_30d);
        }
        setProducts(list);
        if (data.categories?.length) setCategories(data.categories);
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, dealsOnly, maxPrice, minRating, sort]);

  const tickerItems = useMemo(
    () => allCatalog.filter((p) => p.deal_active || p.is_lowest_30d).slice(0, 6),
    [allCatalog],
  );

  const isFiltered =
    Boolean(search.trim()) ||
    category !== 'all' ||
    dealsOnly ||
    maxPrice !== '' ||
    minRating !== '' ||
    sort !== 'newest';

  const dealPool = useMemo(() => {
    const score = (p) => {
      const savings = p.deal_active ? p.price - p.effective_price : 0;
      return (p.deal_active ? 1000 : p.is_lowest_30d ? 500 : 0) + savings * 2 + p.effective_price * 0.25;
    };
    return [...products].sort((a, b) => score(b) - score(a));
  }, [products]);

  const showBento = !loading && !isFiltered && dealPool.length >= 4;
  const heroProduct = showBento ? dealPool[0] : null;
  const sideProducts = showBento ? dealPool.slice(1, 3) : [];
  const featuredIds = new Set(showBento ? [heroProduct.id, ...sideProducts.map((p) => p.id)] : []);
  const gridSource = showBento ? products.filter((p) => !featuredIds.has(p.id)) : products;
  const wideBannerProduct = showBento && gridSource.length > 4 ? gridSource[4] : null;
  const topGrid = showBento ? gridSource.slice(0, 4) : gridSource;
  const restGrid = showBento && wideBannerProduct ? gridSource.slice(5) : [];

  const totalLowCount = allCatalog.filter((p) => p.deal_active || p.is_lowest_30d).length;

  function resetFilters() {
    setSearch('');
    setCategory('all');
    setDealsOnly(false);
    setMaxPrice('');
    setMinRating('');
    setSort('newest');
    setSearchParams({});
  }

  return (
    <div className="bg-[#0E0F12]">
      {/* Live 30d Lows Telemetry Ticker */}
      {tickerItems.length > 0 && (
        <div className="border-b border-[#262A33] bg-[#0B0C0F]">
          <div className="no-scrollbar mx-auto flex max-w-[1400px] items-center gap-6 overflow-x-auto px-4 py-2 font-mono text-[11px] sm:px-6">
            <span className="flex shrink-0 items-center gap-1.5 font-bold uppercase tracking-wider text-[#B6F500]">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
              </svg>
              Live 30d Lows
            </span>

            {tickerItems.map((item) => {
              const pct =
                item.deal_active && item.price > 0
                  ? Math.round(((item.price - item.effective_price) / item.price) * 100)
                  : 0;
              return (
                <Link
                  key={item.id}
                  to={`/products/${item.id}`}
                  className="flex shrink-0 items-center gap-2 border-l border-[#262A33] pl-6 text-zinc-300 transition hover:text-white"
                >
                  <span className="max-w-[170px] truncate font-semibold uppercase">
                    {item.title}
                  </span>
                  <span className="font-bold text-[#B6F500]">
                    {formatPrice(item.effective_price)}
                  </span>
                  {item.deal_active && (
                    <span className="text-zinc-500">
                      (-{pct}% · was {formatPrice(item.price)})
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
        {/* Heading + Quick Mode Pills */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#F5F5F4] sm:text-3xl">
              Hardware Lab · Precision Desk Gear
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Two-sided smart price tracker: verified 30-day lows, target-price reminders, and timed flash drops.
            </p>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <button
              type="button"
              onClick={() => setDealsOnly(false)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 font-semibold transition ${
                !dealsOnly
                  ? 'border border-[#3A4150] bg-[#1D2026] text-[#F5F5F4]'
                  : 'border border-[#262A33] bg-[#16181D] text-zinc-400 hover:text-white'
              }`}
            >
              All ({allCatalog.length || products.length})
            </button>
            <button
              type="button"
              onClick={() => setDealsOnly(true)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 font-semibold transition ${
                dealsOnly
                  ? 'bg-[#B6F500] text-[#0E0F12]'
                  : 'border border-[#B6F500]/40 bg-[#16181D] text-[#B6F500] hover:bg-[#B6F500]/10'
              }`}
            >
              30d Lows ({totalLowCount})
            </button>
          </div>
        </div>

        {/* Asymmetric Bento Mosaic (Default View) */}
        {showBento && (
          <section className="mb-6 grid gap-4 lg:grid-cols-12">
            <BentoHeroCard product={heroProduct} />
            <div className="flex flex-col gap-4 lg:col-span-5">
              {sideProducts.map((p) => (
                <BentoSideCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Top 4-Card Row (when Bento is active) */}
        {showBento && topGrid.length > 0 && (
          <section className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topGrid.map((product) => (
              <LabProductCard key={product.id} product={product} />
            ))}
          </section>
        )}

        {/* Wide Horizontal Feature Strip */}
        {wideBannerProduct && (
          <section className="mb-10">
            <BentoWideBanner product={wideBannerProduct} />
          </section>
        )}

        {/* Filter Toolbar (for full 48-product catalog exploration) */}
        <section className="mb-6 rounded-2xl border border-[#262A33] bg-[#16181D] p-4">
          <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1">
            {['all', ...categories].map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                    active
                      ? 'bg-[#B6F500] text-[#0E0F12]'
                      : 'border border-[#262A33] bg-[#0E0F12] text-zinc-300 hover:border-[#3A4150] hover:text-white'
                  }`}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by product name or specs..."
                className="w-full min-w-0 rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2 text-sm text-[#F5F5F4] placeholder-zinc-500 focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max price ($)"
                className="w-full min-w-0 rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#F5F5F4] placeholder-zinc-500 focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              >
                <option value="">Any Rating</option>
                <option value="4.0">4.0+ stars</option>
                <option value="4.5">4.5+ stars</option>
                <option value="4.8">4.8+ stars</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              >
                <option value="newest">Sort: Featured</option>
                <option value="price_asc">Price: Low → High</option>
                <option value="price_desc">Price: High → Low</option>
                <option value="rating_desc">Highest Rated</option>
              </select>
            </div>

            <div className="flex items-center justify-end md:col-span-1">
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer font-mono text-[11px] font-semibold uppercase tracking-wide text-zinc-400 transition hover:text-[#B6F500]"
              >
                Reset
              </button>
            </div>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-[#1F1014] px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Section Header + Remaining / Filtered Grid */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-[#F5F5F4]">
            {showBento ? 'Full Hardware Catalog' : dealsOnly ? 'Deals & 30-Day Lows' : 'Catalog Results'}
          </h2>
          <span className="font-mono text-xs text-zinc-500">
            {loading
              ? 'Loading...'
              : showBento
                ? `${restGrid.length} more items`
                : `${products.length} item${products.length === 1 ? '' : 's'}`}
          </span>
        </div>

        {!loading && !error && (showBento ? restGrid.length === 0 : products.length === 0) ? (
          <div className="rounded-2xl border border-[#262A33] bg-[#16181D] px-6 py-16 text-center">
            <p className="text-base font-semibold text-[#F5F5F4]">No gear matches those filters.</p>
            <p className="mt-1 text-sm text-zinc-400">Try clearing your search or widening the price cap.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 cursor-pointer rounded-lg bg-[#B6F500] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wide text-[#0E0F12] hover:bg-[#C8FF1A]"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(showBento ? restGrid : products).map((product) => (
              <LabProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

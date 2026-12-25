import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { formatCountdown, formatPrice, toDateTimeLocalValue } from '../lib/pricing.js';

const EMPTY_FORM = {
  title: '',
  category: 'Keyboards',
  price: '',
  stock: '10',
  rating: '4.5',
  image_url: '',
  description: '',
  is_active: true,
};

function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0F12]/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#262A33] bg-[#16181D] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#F5F5F4]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg px-2 py-1 text-sm text-zinc-400 hover:bg-[#1D2026] hover:text-white"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [filterText, setFilterText] = useState('');
  const [filterCat, setFilterCat] = useState('all');

  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);

  const [dealProduct, setDealProduct] = useState(null);
  const [dealPrice, setDealPrice] = useState('');
  const [dealEndsAt, setDealEndsAt] = useState('');
  const [savingDeal, setSavingDeal] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/admin/products');
      setProducts(data.products || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category))].sort(),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return products.filter((p) => {
      if (filterCat !== 'all' && p.category !== filterCat) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, filterText, filterCat]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingProduct('new');
    setFeedback({ type: '', message: '' });
  }

  function openEdit(product) {
    setForm({
      title: product.title,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
      rating: String(product.rating),
      image_url: product.image_url,
      description: product.description,
      is_active: product.is_active === 1,
    });
    setEditingProduct(product);
    setFeedback({ type: '', message: '' });
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSavingForm(true);
    setFeedback({ type: '', message: '' });

    const payload = {
      title: form.title.trim(),
      category: form.category.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
      rating: Number(form.rating),
      image_url: form.image_url.trim() || undefined,
      description: form.description.trim(),
      ...(editingProduct !== 'new' ? { is_active: form.is_active ? 1 : 0 } : {}),
    };

    try {
      if (editingProduct === 'new') {
        await apiRequest('/api/admin/products', { method: 'POST', body: payload });
        setFeedback({ type: 'ok', message: `Created "${payload.title}" and logged initial price history.` });
      } else {
        const res = await apiRequest(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: payload,
        });
        setFeedback({
          type: 'ok',
          message: res.price_changed
            ? `Updated "${payload.title}" and logged new regular price.`
            : `Updated "${payload.title}".`,
        });
      }
      setEditingProduct(null);
      await loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSavingForm(false);
    }
  }

  function openDeal(product) {
    setDealProduct(product);
    setDealPrice(
      product.deal_active
        ? String(product.special_price)
        : String(Math.max(1, Math.round(product.price * 0.85 * 100) / 100)),
    );
    setDealEndsAt(toDateTimeLocalValue(product.deal_active ? product.special_price_ends_at : null));
    setFeedback({ type: '', message: '' });
  }

  async function handleSaveDeal(e) {
    e.preventDefault();
    setSavingDeal(true);
    setFeedback({ type: '', message: '' });
    try {
      const isoEnd = new Date(dealEndsAt).toISOString();
      await apiRequest(`/api/admin/products/${dealProduct.id}/deal`, {
        method: 'PATCH',
        body: { special_price: Number(dealPrice), special_price_ends_at: isoEnd },
      });
      setFeedback({
        type: 'ok',
        message: `Timed deal active on "${dealProduct.title}" at ${formatPrice(dealPrice)}.`,
      });
      setDealProduct(null);
      await loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSavingDeal(false);
    }
  }

  async function handleClearDeal() {
    setSavingDeal(true);
    setFeedback({ type: '', message: '' });
    try {
      await apiRequest(`/api/admin/products/${dealProduct.id}/deal`, {
        method: 'PATCH',
        body: { special_price: null },
      });
      setFeedback({ type: 'ok', message: `Cleared timed deal on "${dealProduct.title}".` });
      setDealProduct(null);
      await loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSavingDeal(false);
    }
  }

  async function handleDelete(product) {
    const confirmed = window.confirm(
      `Remove "${product.title}"? Ordered items are soft-deactivated to preserve order history.`,
    );
    if (!confirmed) return;
    setFeedback({ type: '', message: '' });
    try {
      const res = await apiRequest(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      setFeedback({
        type: 'ok',
        message: res.soft_deactivated
          ? `"${product.title}" is referenced by past orders and was soft-deactivated.`
          : `Deleted "${product.title}".`,
      });
      await loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  const activeDeals = products.filter((p) => p.deal_active).length;
  const outOfStock = products.filter((p) => p.is_active === 1 && p.stock === 0).length;
  const totalAlerts = products.reduce((sum, p) => sum + Number(p.active_alert_count || 0), 0);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F5F5F4] sm:text-3xl">
            Admin Lab · Inventory &amp; Demand
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Track shopper target-price demand and launch timed special deals to convert alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="cursor-pointer rounded-xl bg-[#B6F500] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0E0F12] transition hover:bg-[#C8FF1A]"
        >
          + Add Product
        </button>
      </div>

      {/* KPI Row */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Total Products
          </span>
          <p className="mt-1 font-mono text-3xl font-bold text-[#F5F5F4]">{products.length}</p>
          <span className="text-xs text-zinc-500">Across {categories.length} categories</span>
        </div>
        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Active Timed Deals
          </span>
          <p className="mt-1 font-mono text-3xl font-bold text-[#B6F500]">{activeDeals}</p>
          <span className="text-xs text-zinc-500">Live countdown pricing</span>
        </div>
        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Out of Stock (Active)
          </span>
          <p className="mt-1 font-mono text-3xl font-bold text-rose-400">{outOfStock}</p>
          <span className="text-xs text-zinc-500">Blocked from checkout</span>
        </div>
        <div className="rounded-2xl border border-[#262A33] bg-[#16181D] p-5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Shopper Price Alerts
          </span>
          <p className="mt-1 font-mono text-3xl font-bold text-[#B6F500]">{totalAlerts}</p>
          <span className="text-xs text-zinc-500">Active target trackers</span>
        </div>
      </div>

      {feedback.message && (
        <div
          className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-[#B6F500]/40 bg-[#B6F500]/10 text-[#B6F500]'
              : 'border-rose-500/40 bg-[#261217] text-rose-200'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Search / Filter for 48+ Products */}
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[#262A33] bg-[#16181D] p-3">
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Search inventory by title or category..."
          className="min-w-[200px] flex-1 rounded-lg border border-[#262A33] bg-[#0E0F12] px-3.5 py-2 text-sm text-[#F5F5F4] placeholder-zinc-500 focus:border-[#B6F500] focus:outline-none"
        />
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <span className="px-2 font-mono text-xs text-zinc-500">
          {filteredProducts.length} / {products.length}
        </span>
      </div>

      {/* Inventory Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#262A33] bg-[#16181D]">
        <table className="min-w-full divide-y divide-[#262A33] text-left text-sm">
          <thead className="bg-[#0E0F12]/70 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Price / Deal</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Price Demand</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#262A33]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center font-mono text-xs text-zinc-500">
                  Loading inventory...
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => (
                <tr key={p.id} className={`transition hover:bg-[#1D2026]/50 ${p.is_active === 0 ? 'opacity-50' : ''}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.image_url}
                        alt={p.title}
                        onError={(e) => {
                          e.currentTarget.src = `https://placehold.co/120x90/1d2026/a1a1aa.png?text=${encodeURIComponent(p.category)}`;
                        }}
                        className="h-11 w-14 shrink-0 rounded-lg bg-[#F5F5F4] object-cover"
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/products/${p.id}`}
                          className="font-semibold text-[#F5F5F4] transition hover:text-[#B6F500]"
                        >
                          {p.title}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          <span>{p.category}</span>
                          <span>· ★ {p.rating.toFixed(1)}</span>
                          {p.is_active === 0 && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <div
                      className={`font-mono font-bold ${
                        p.deal_active ? 'text-[#B6F500]' : 'text-[#F5F5F4]'
                      }`}
                    >
                      {formatPrice(p.effective_price)}
                    </div>
                    {p.deal_active ? (
                      <div className="font-mono text-[11px] text-zinc-400">
                        <span className="mr-1.5 text-zinc-600 line-through">{formatPrice(p.price)}</span>
                        {formatCountdown(p.special_price_ends_at)}
                      </div>
                    ) : (
                      <div className="font-mono text-[11px] text-zinc-500">
                        30d low: {formatPrice(p.lowest_price_30d)}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                        p.stock === 0
                          ? 'bg-rose-500/15 text-rose-300'
                          : p.stock < 10
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-[#0E0F12] text-zinc-200 ring-1 ring-[#262A33]'
                      }`}
                    >
                      {p.stock === 0 ? 'OUT' : p.stock}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-[#B6F500]">
                      {p.active_alert_count} tracker{p.active_alert_count === 1 ? '' : 's'}
                    </div>
                    <div className="font-mono text-[11px] text-zinc-400">
                      Avg target:{' '}
                      <span className="text-[#F5F5F4]">
                        {p.avg_target_price !== null ? formatPrice(p.avg_target_price) : '—'}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDeal(p)}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                          p.deal_active
                            ? 'bg-[#B6F500] text-[#0E0F12] hover:bg-[#C8FF1A]'
                            : 'border border-[#B6F500]/40 bg-[#B6F500]/10 text-[#B6F500] hover:bg-[#B6F500]/20'
                        }`}
                      >
                        {p.deal_active ? 'Edit Deal' : 'Set Deal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="cursor-pointer rounded-lg border border-[#262A33] bg-[#0E0F12] px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-200 hover:border-[#3A4150]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="cursor-pointer rounded-lg border border-rose-500/40 bg-[#261217]/60 px-2.5 py-1 font-mono text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Product Modal */}
      {editingProduct && (
        <Modal
          title={editingProduct === 'new' ? 'Add New Product' : `Edit ${editingProduct.title}`}
          onClose={() => setEditingProduct(null)}
        >
          <form onSubmit={handleSaveProduct} className="space-y-3.5">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Title
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Category
                </label>
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Regular Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Stock
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Rating (0–5)
                </label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  required
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: e.target.value })}
                  className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Image URL <span className="text-zinc-600">(optional)</span>
              </label>
              <input
                type="url"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Description
              </label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            {editingProduct !== 'new' && (
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-[#262A33] bg-[#0E0F12] accent-[#B6F500]"
                />
                Visible in public catalog (active)
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="cursor-pointer rounded-lg border border-[#262A33] px-4 py-2 font-mono text-xs text-zinc-300 hover:bg-[#1D2026]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingForm}
                className="cursor-pointer rounded-lg bg-[#B6F500] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0E0F12] hover:bg-[#C8FF1A] disabled:opacity-60"
              >
                {savingForm ? 'Saving...' : editingProduct === 'new' ? 'Create Product' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Timed Deal Modal */}
      {dealProduct && (
        <Modal title={`Timed Deal · ${dealProduct.title}`} onClose={() => setDealProduct(null)}>
          <div className="mb-4 rounded-xl border border-[#262A33] bg-[#0E0F12] p-3.5 font-mono text-xs text-zinc-300">
            <div className="flex justify-between">
              <span className="text-zinc-500">REGULAR LIST PRICE</span>
              <span className="font-bold text-[#F5F5F4]">{formatPrice(dealProduct.price)}</span>
            </div>
            <div className="mt-1.5 flex justify-between">
              <span className="text-zinc-500">SHOPPER DEMAND</span>
              <span className="font-bold text-[#B6F500]">
                {dealProduct.active_alert_count} tracker{dealProduct.active_alert_count === 1 ? '' : 's'}
                {dealProduct.avg_target_price !== null
                  ? ` · avg ${formatPrice(dealProduct.avg_target_price)}`
                  : ''}
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveDeal} className="space-y-4">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Special Price ($) — below {formatPrice(dealProduct.price)}
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={Math.max(0.01, dealProduct.price - 0.01).toFixed(2)}
                required
                value={dealPrice}
                onChange={(e) => setDealPrice(e.target.value)}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-sm text-[#B6F500] focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Deal Expires At (local time)
              </label>
              <input
                type="datetime-local"
                required
                value={dealEndsAt}
                onChange={(e) => setDealEndsAt(e.target.value)}
                className="w-full rounded-lg border border-[#262A33] bg-[#0E0F12] px-3 py-2 font-mono text-sm text-[#F5F5F4] focus:border-[#B6F500] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {dealProduct.deal_active ? (
                <button
                  type="button"
                  disabled={savingDeal}
                  onClick={handleClearDeal}
                  className="cursor-pointer rounded-lg border border-rose-500/40 bg-[#261217] px-3 py-2 font-mono text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Clear Deal
                </button>
              ) : (
                <span />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDealProduct(null)}
                  className="cursor-pointer rounded-lg border border-[#262A33] px-4 py-2 font-mono text-xs text-zinc-300 hover:bg-[#1D2026]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDeal}
                  className="cursor-pointer rounded-lg bg-[#B6F500] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0E0F12] hover:bg-[#C8FF1A] disabled:opacity-60"
                >
                  {savingDeal ? 'Saving...' : 'Launch Deal'}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

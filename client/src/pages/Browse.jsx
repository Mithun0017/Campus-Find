import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api.js';
import ItemCard from '../components/ItemCard.jsx';
import { EmptyState, Field, SkeletonGrid } from '../components/ui.jsx';
import { CATEGORIES, LOCATIONS, STATUS_LABELS } from '../constants.js';

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'recent', label: 'Most recent event date' },
  { value: 'oldest_event', label: 'Earliest event date' },
  { value: 'most_claims', label: 'Most claimed' },
  { value: 'title', label: 'Title A–Z' },
];

export default function Browse() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [keyword, setKeyword] = useState('');

  const filters = useMemo(
    () => ({
      q: params.get('q') || '',
      type: params.get('type') || 'all',
      category: params.get('category') || 'all',
      location: params.get('location') || 'all',
      status: params.get('status') || 'all',
      from: params.get('from') || '',
      to: params.get('to') || '',
      sort: params.get('sort') || 'newest',
      page: params.get('page') || '1',
    }),
    [params],
  );

  const queryString = params.toString();

  // Keep the keyword box in sync when the URL changes (back button, nav links).
  useEffect(() => {
    setKeyword(params.get('q') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get('q')]);

  // Debounce typing so we do not fire a request per keystroke.
  useEffect(() => {
    const current = params.get('q') || '';
    if (keyword === current) return undefined;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (keyword.trim()) next.set('q', keyword);
      else next.delete('q');
      next.delete('page');
      setParams(next);
    }, 380);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .get(`/api/items${qs({ ...filters, limit: 12 })}`)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [queryString]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value === undefined || value === null || value === 'all') next.delete(key);
      else next.set(key, String(value));
    });
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };

  const reset = () => setParams(new URLSearchParams());
  const activeCount = ['q', 'type', 'category', 'location', 'status', 'from', 'to'].filter((k) =>
    params.get(k),
  ).length;

  const page = Number(data.page || 1);
  const totalPages = Number(data.totalPages || 1);

  const goToPage = (p) => {
    if (p < 1 || p > totalPages) return;
    update({ page: p });
  };

  return (
    <div className="container section">
      <div className="page-head">
        <div>
          <h1>Browse items</h1>
          <p className="muted">
            {loading ? 'Searching…' : `${data.total} listing${data.total === 1 ? '' : 's'} match your filters`}
          </p>
        </div>
        <div className="row gap-sm">
          <button
            type="button"
            className="btn btn--outline btn--sm filters-toggle"
            onClick={() => setShowFilters((v) => !v)}
          >
            ⚙ Filters {activeCount ? `(${activeCount})` : ''}
          </button>
          {activeCount ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
              Clear all
            </button>
          ) : null}
        </div>
      </div>

      <div className="browse">
        <aside className={`browse__filters card ${showFilters ? 'is-open' : ''}`}>
          <div className="seg">
            {[
              { value: 'all', label: 'All' },
              { value: 'lost', label: 'Lost' },
              { value: 'found', label: 'Found' },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                className={`seg__btn ${filters.type === t.value ? 'is-active' : ''}`}
                onClick={() => update({ type: t.value })}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Field label="Keyword">
            <input
              className="input"
              value={keyword}
              placeholder="wallet, bottle, keys…"
              onChange={(e) => setKeyword(e.target.value)}
            />
          </Field>

          <Field label="Category">
            <select className="input" value={filters.category} onChange={(e) => update({ category: e.target.value })}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Location">
            <select className="input" value={filters.location} onChange={(e) => update({ location: e.target.value })}>
              <option value="all">Any location</option>
              {LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Status">
            <select className="input" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
              <option value="all">Any status</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>

          <div className="row gap-sm">
            <Field label="From date">
              <input
                className="input"
                type="date"
                value={filters.from}
                onChange={(e) => update({ from: e.target.value })}
              />
            </Field>
            <Field label="To date">
              <input
                className="input"
                type="date"
                value={filters.to}
                onChange={(e) => update({ to: e.target.value })}
              />
            </Field>
          </div>

          <Field label="Sort by">
            <select className="input" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </aside>

        <div className={`browse__results ${loading && data.items.length ? 'is-loading' : ''}`}>
          {error ? (
            <EmptyState icon="⚠️" title="Could not load items">
              {error}
            </EmptyState>
          ) : loading && !data.items.length ? (
            <SkeletonGrid count={6} />
          ) : data.items.length ? (
            <>
              <div className="grid grid--3">
                {data.items.map((item) => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </div>

              {totalPages > 1 ? (
                <nav className="pagination" aria-label="Pagination">
                  <button type="button" className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                    ← Prev
                  </button>
                  <span className="muted small">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={page >= totalPages}
                    onClick={() => goToPage(page + 1)}
                  >
                    Next →
                  </button>
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon="🔍"
              title="No items match those filters"
              action={
                <button type="button" className="btn btn--outline btn--sm" onClick={reset}>
                  Clear filters
                </button>
              }
            >
              Try a different keyword, category or date range.
            </EmptyState>
          )}

          {!loading && !error && data.items.length ? (
            <p className="muted small browse__hint">
              Found your item? Open it and use <strong>Claim ownership</strong> —{' '}
              <Link to="/report">or report it as lost</Link> so we can match it for you.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

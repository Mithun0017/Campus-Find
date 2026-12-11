import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, qs } from '../api.js';
import ItemCard from '../components/ItemCard.jsx';
import PosterImage from '../components/PosterImage.jsx';
import { EmptyState, Spinner } from '../components/ui.jsx';
import { useAuth } from '../AuthContext.jsx';

function StatCard({ value, label, tone }) {
  return (
    <div className={`stat stat--${tone || 'brand'}`}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}

const STEPS = [
  {
    icon: '📝',
    title: '1 · Report',
    body: 'Lost something? Post a lost report. Found something? Post a found item and set secret verification questions.',
  },
  {
    icon: '🔍',
    title: '2 · Discover',
    body: 'Search and filter by category, location and date. Our smart matcher suggests likely counterparts automatically.',
  },
  {
    icon: '🛡',
    title: '3 · Verify',
    body: 'Claimants answer the finder’s questions. Answers are scored, so the reporter can hand over with confidence.',
  },
  {
    icon: '🤝',
    title: '4 · Reclaim',
    body: 'Approve the claim, get notified instantly, and arrange a safe campus handover.',
  },
];

export default function Home() {
  const [meta, setMeta] = useState(null);
  const [found, setFound] = useState([]);
  const [lost, setLost] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('');
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/api/items/metadata'),
      api.get(`/api/items${qs({ type: 'found', status: 'open', limit: 3, sort: 'newest' })}`),
      api.get(`/api/items${qs({ type: 'lost', status: 'open', limit: 3, sort: 'newest' })}`),
    ])
      .then(([m, f, l]) => {
        if (cancelled) return;
        setMeta(m);
        setFound(f.items);
        setLost(l.items);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const search = (e) => {
    e.preventDefault();
    navigate(`/browse${term.trim() ? `?q=${encodeURIComponent(term.trim())}` : ''}`);
  };

  const stats = meta?.stats;

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <span className="pill">🛡 Smart ownership verification</span>
            <h1>
              Lost something on campus?
              <br />
              <span className="grad">Campus Find brings it back.</span>
            </h1>
            <p className="hero__lead">
              One portal for the whole campus: report lost items, post found belongings, and let a
              verification engine confirm who the real owner is before anything changes hands.
            </p>

            <form className="hero__search" onSubmit={search}>
              <span aria-hidden="true">🔍</span>
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Try “black wallet”, “ID card”, “water bottle”…"
                aria-label="Search items"
              />
              <button className="btn btn--primary" type="submit">
                Search
              </button>
            </form>

            <div className="hero__actions">
              <Link className="btn btn--primary" to={isAuthenticated ? '/report' : '/register'}>
                {isAuthenticated ? '➕ Report an item' : 'Get started free'}
              </Link>
              <Link className="btn btn--outline" to="/browse?type=found">
                Browse found items
              </Link>
            </div>

            {stats ? (
              <div className="hero__stats">
                <StatCard value={stats.total} label="Total listings" tone="brand" />
                <StatCard value={stats.found} label="Found & waiting" tone="info" />
                <StatCard value={stats.lost} label="Lost reports" tone="danger" />
                <StatCard value={stats.resolved} label="Returned to owners" tone="ok" />
              </div>
            ) : null}
          </div>

          <aside className="hero__panel">
            <div className="hero__panel-photo">
              <div className="hero__panel-placeholder" role="img" aria-label="Campus lost and found">
                <span>Campus Find</span>
              </div>
              <div className="hero__panel-photo-overlay" aria-hidden="true" />
              <div className="hero__panel-photo-caption">
                <span className="badge badge--brand">📍 Central Campus</span>
                <strong>Live lost &amp; found board</strong>
              </div>
            </div>

            <div className="hero__panel-body">
              <div className="hero__panel-head">
                <span className="dot dot--ok" /> Newest listings
              </div>
              {loading ? (
                <Spinner label="Loading activity…" />
              ) : (
                <ul className="hero__feed">
                  {[...found, ...lost].slice(0, 5).map((item) => (
                    <li key={item.id}>
                      <Link to={`/items/${item.id}`}>
                        <PosterImage
                          className="hero__thumb"
                          src={item.imageUrl}
                          alt={item.title}
                          category={item.category}
                        />
                        <span className="hero__feed-text">
                          <strong>{item.title}</strong>
                          <small className="muted">
                            {item.location} · {item.owner.name}
                          </small>
                        </span>
                        <span className={`badge badge--${item.type} hero__feed-badge`}>
                          {item.type === 'lost' ? 'Lost' : 'Found'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="hero__panel-cta" to="/browse">
                View everything →
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="container section">
        <div className="section__head">
          <div>
            <h2>How Campus Find works</h2>
            <p className="muted">Four steps from “I lost it” to “I got it back”.</p>
          </div>
        </div>
        <div className="steps">
          {STEPS.map((s) => (
            <div className="card step" key={s.title}>
              <span className="step__icon" aria-hidden="true">
                {s.icon}
              </span>
              <h3>{s.title}</h3>
              <p className="muted small">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="section__head">
          <div>
            <h2>Recently found</h2>
            <p className="muted">Items handed in and waiting to be verified.</p>
          </div>
          <Link className="btn btn--ghost btn--sm" to="/browse?type=found">
            See all found
          </Link>
        </div>
        {found.length ? (
          <div className="grid grid--3">
            {found.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState icon="🎒" title="No found items yet">
            Be the first to report something you found on campus.
          </EmptyState>
        )}
      </section>

      <section className="container section">
        <div className="section__head">
          <div>
            <h2>Latest lost reports</h2>
            <p className="muted">Someone on campus is missing these — keep an eye out.</p>
          </div>
          <Link className="btn btn--ghost btn--sm" to="/browse?type=lost">
            See all lost
          </Link>
        </div>
        {lost.length ? (
          <div className="grid grid--3">
            {lost.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState icon="🔎" title="No lost reports yet" />
        )}
      </section>

      <section className="container section">
        <div className="card cta">
          <div>
            <h2>Found something? Be the hero.</h2>
            <p className="muted">
              It takes 30 seconds to list a found item. Add verification questions so only the real owner
              can claim it.
            </p>
          </div>
          <Link className="btn btn--primary" to={isAuthenticated ? '/report' : '/register'}>
            Report a found item
          </Link>
        </div>
      </section>
    </>
  );
}

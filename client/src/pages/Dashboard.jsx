import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ClaimCard from '../components/ClaimCard.jsx';
import ItemCard from '../components/ItemCard.jsx';
import { Alert, Badge, EmptyState, Field, PageLoader, Spinner, useToast } from '../components/ui.jsx';
import { DEPARTMENTS, STATUS_LABELS, initials } from '../constants.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: '📊' },
  { id: 'listings', label: 'My listings', icon: '🗂' },
  { id: 'received', label: 'Claims received', icon: '📥' },
  { id: 'sent', label: 'My claims', icon: '📤' },
  { id: 'profile', label: 'Profile', icon: '⚙️' },
];

function ProfilePanel() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    name: user?.name || '',
    department: user?.department || '',
    phone: user?.phone || '',
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateProfile(form);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error('New passwords do not match.');
    setBusy(true);
    try {
      await updateProfile({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dash-grid">
      <form className="card form" onSubmit={saveProfile}>
        <h3>Profile details</h3>
        <div className="profile-head">
          <span className="avatar avatar--lg">{initials(user?.name)}</span>
          <div>
            <strong>{user?.name}</strong>
            <div className="muted small">{user?.email}</div>
            <Badge tone={user?.role === 'admin' ? 'brand' : user?.role === 'staff' ? 'info' : 'muted'}>
              {user?.role}
            </Badge>
          </div>
        </div>
        <Field label="Full name">
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Department">
          <select
            className="input"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          >
            <option value="">Not specified</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Phone">
          <input
            className="input"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+91 …"
          />
        </Field>
        <button type="submit" className="btn btn--primary" disabled={busy}>
          Save profile
        </button>
      </form>

      <form className="card form" onSubmit={savePassword}>
        <h3>Change password</h3>
        <Field label="Current password" required>
          <input
            className="input"
            type="password"
            value={pw.currentPassword}
            onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
          />
        </Field>
        <Field label="New password" required hint="At least 6 characters.">
          <input
            className="input"
            type="password"
            value={pw.newPassword}
            onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
          />
        </Field>
        <Field label="Confirm new password" required>
          <input
            className="input"
            type="password"
            value={pw.confirm}
            onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
          />
        </Field>
        <button type="submit" className="btn btn--outline" disabled={busy}>
          Update password
        </button>
      </form>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';

  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState({ items: [], counts: {} });
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mine, rec, sen] = await Promise.all([
        api.get('/api/items/mine'),
        api.get('/api/claims/received'),
        api.get('/api/claims/mine'),
      ]);
      setListings(mine);
      setReceived(rec.claims);
      setSent(sen.claims);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (claim, note, action) => {
    setBusy(true);
    try {
      await api.post(`/api/claims/${claim.id}/${action}`, { note });
      toast.success(action === 'approve' ? 'Claim approved.' : 'Claim rejected.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (claim) => {
    setBusy(true);
    try {
      await api.post(`/api/claims/${claim.id}/cancel`);
      toast.success('Claim withdrawn.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const removeListing = async (item) => {
    setBusy(true);
    try {
      await api.del(`/api/items/${item.id}`);
      toast.success('Listing deleted.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const setTab = (id) => {
    const next = new URLSearchParams(params);
    if (id === 'overview') next.delete('tab');
    else next.set('tab', id);
    setParams(next);
  };

  const pendingReceived = received.filter((c) => c.status === 'pending');
  const pendingSent = sent.filter((c) => c.status === 'pending');
  const approvedSent = sent.filter((c) => c.status === 'approved');

  return (
    <div className="container section">
      <div className="page-head">
        <div>
          <h1>Hi {user?.name?.split(' ')[0]} 👋</h1>
          <p className="muted">Manage your listings, verify ownership claims and track your requests.</p>
        </div>
        <Link className="btn btn--primary" to="/report">
          ➕ Report an item
        </Link>
      </div>

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span aria-hidden="true">{t.icon}</span> {t.label}
            {t.id === 'received' && pendingReceived.length ? (
              <span className="tab__count">{pendingReceived.length}</span>
            ) : null}
            {t.id === 'sent' && pendingSent.length ? <span className="tab__count">{pendingSent.length}</span> : null}
          </button>
        ))}
      </nav>

      {loading ? (
        <PageLoader label="Loading your dashboard…" />
      ) : tab === 'overview' ? (
        <>
          <div className="stats-row">
            <div className="card stat-card">
              <span className="stat-card__value">{listings.counts.total ?? 0}</span>
              <span className="muted small">Listings published</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--ok">{listings.counts.open ?? 0}</span>
              <span className="muted small">Still open</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--warn">{pendingReceived.length}</span>
              <span className="muted small">Claims awaiting your decision</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--brand">{approvedSent.length}</span>
              <span className="muted small">Claims approved for you</span>
            </div>
          </div>

          <div className="dash-grid">
            <section className="card">
              <div className="section__head section__head--tight">
                <h3>Claims needing your decision</h3>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setTab('received')}>
                  Open queue
                </button>
              </div>
              {pendingReceived.length ? (
                <div className="stack">
                  {pendingReceived.slice(0, 3).map((c) => (
                    <ClaimCard
                      key={c.id}
                      claim={c}
                      mode="received"
                      busy={busy}
                      onApprove={(claim, note) => decide(claim, note, 'approve')}
                      onReject={(claim, note) => decide(claim, note, 'reject')}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState icon="✅" title="Nothing to review" >
                  You have no pending claims right now.
                </EmptyState>
              )}
            </section>

            <section className="card">
              <div className="section__head section__head--tight">
                <h3>Your latest listings</h3>
                <Link className="btn btn--ghost btn--sm" to="/dashboard?tab=listings">
                  Manage
                </Link>
              </div>
              {listings.items.length ? (
                <ul className="mini-list">
                  {listings.items.slice(0, 5).map((item) => (
                    <li key={item.id}>
                      <Link to={`/items/${item.id}`}>
                        <Badge tone={item.type}>{item.type}</Badge>
                        <span className="mini-list__title">{item.title}</span>
                        <Badge tone="muted">{STATUS_LABELS[item.status]}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="🗂" title="No listings yet" action={<Link className="btn btn--outline btn--sm" to="/report">Report an item</Link>}>
                  Publish your first lost or found report.
                </EmptyState>
              )}
            </section>
          </div>
        </>
      ) : tab === 'listings' ? (
        listings.items.length ? (
          <>
            <div className="row gap-sm wrap dash-filters">
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <span className="chip chip--sm" key={value}>
                  {label}: {listings.items.filter((i) => i.status === value).length}
                </span>
              ))}
            </div>
            <div className="stack">
              {listings.items.map((item) => (
                <div className="card row-card" key={item.id}>
                  <ItemCard item={item} />
                  <div className="row-card__side">
                    <div className="row gap-xs wrap">
                      <Badge tone={item.type}>{item.type}</Badge>
                      <Badge tone="muted">{STATUS_LABELS[item.status]}</Badge>
                      {item.pendingClaims > 0 ? <Badge tone="warn">{item.pendingClaims} pending</Badge> : null}
                    </div>
                    <div className="row gap-xs">
                      <Link className="btn btn--ghost btn--sm" to={`/items/${item.id}`}>
                        Manage
                      </Link>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm btn--danger-text"
                        disabled={busy}
                        onClick={() => removeListing(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyState icon="🗂" title="You have no listings" action={<Link className="btn btn--primary btn--sm" to="/report">Report an item</Link>}>
            Anything you report will appear here.
          </EmptyState>
        )
      ) : tab === 'received' ? (
        received.length ? (
          <div className="stack">
            {received.map((c) => (
              <ClaimCard
                key={c.id}
                claim={c}
                mode="received"
                busy={busy}
                onApprove={(claim, note) => decide(claim, note, 'approve')}
                onReject={(claim, note) => decide(claim, note, 'reject')}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon="📥" title="No claims received yet">
            When someone claims an item you reported, it will show up here with their verification score.
          </EmptyState>
        )
      ) : tab === 'sent' ? (
        sent.length ? (
          <div className="stack">
            {sent.map((c) => (
              <ClaimCard key={c.id} claim={c} mode="sent" busy={busy} onCancel={cancel} />
            ))}
          </div>
        ) : (
          <EmptyState icon="📤" title="You have not claimed anything yet" action={<Link className="btn btn--outline btn--sm" to="/browse?type=found">Browse found items</Link>}>
            Found your lost item? Open it and claim ownership.
          </EmptyState>
        )
      ) : (
        <ProfilePanel />
      )}

      {tab !== 'profile' && !loading ? (
        <Alert tone="info">
          Tip: add verification questions to every found item you post — it is the fastest way to make sure the
          right person gets it back.
        </Alert>
      ) : null}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api.js';
import { Badge, EmptyState, Field, PageLoader, useToast } from '../components/ui.jsx';
import { STATUS_LABELS, formatDateTime, initials, timeAgo } from '../constants.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: '📈' },
  { id: 'users', label: 'Users', icon: '👥' },
  { id: 'items', label: 'Listings', icon: '🗃' },
  { id: 'broadcast', label: 'Broadcast', icon: '📣' },
];

function Bar({ label, value, total, tone = 'brand' }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="bar">
      <div className="bar__head">
        <span className="small">{label}</span>
        <span className="muted small">
          {value} · {pct}%
        </span>
      </div>
      <div className="bar__track">
        <div className={`bar__fill bar__fill--${tone}`} style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
    </div>
  );
}

export default function Admin() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [itemStatus, setItemStatus] = useState('all');
  const [announce, setAnnounce] = useState({ title: '', body: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, u, i] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get(`/api/admin/users${qs({ q: userQuery })}`),
        api.get(`/api/admin/items${qs({ q: itemQuery, status: itemStatus })}`),
      ]);
      setStats(s);
      setUsers(u.users);
      setItems(i.items);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [userQuery, itemQuery, itemStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const setTab = (id) => {
    const next = new URLSearchParams(params);
    if (id === 'overview') next.delete('tab');
    else next.set('tab', id);
    setParams(next);
  };

  const patchUser = async (id, patch) => {
    setBusy(true);
    try {
      await api.patch(`/api/admin/users/${id}`, patch);
      toast.success('User updated.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteUser = async (u) => {
    if (!window.confirm(`Delete ${u.name}? Their listings and claims will also be removed.`)) return;
    setBusy(true);
    try {
      await api.del(`/api/admin/users/${u.id}`);
      toast.success('User deleted.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const patchItem = async (id, status) => {
    setBusy(true);
    try {
      await api.patch(`/api/admin/items/${id}`, { status });
      toast.success(`Listing marked as ${status}.`);
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteItem = async (item) => {
    if (!window.confirm(`Remove “${item.title}” permanently?`)) return;
    setBusy(true);
    try {
      await api.del(`/api/admin/items/${item.id}`);
      toast.success('Listing removed.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const sendAnnouncement = async (e) => {
    e.preventDefault();
    if (!announce.title.trim()) return toast.error('Add a title.');
    setBusy(true);
    try {
      const res = await api.post('/api/admin/announce', announce);
      toast.success(`Announcement delivered to ${res.delivered} users.`);
      setAnnounce({ title: '', body: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const totals = stats?.totals;
  const maxCategory = useMemo(
    () => Math.max(1, ...(stats?.byCategory || []).map((c) => c.count)),
    [stats],
  );

  if (loading && !stats) return <PageLoader label="Loading admin data…" />;

  return (
    <div className="container section">
      <div className="page-head">
        <div>
          <h1>🛡 Admin panel</h1>
          <p className="muted">Moderate the portal, manage members and watch verification activity.</p>
        </div>
        <button type="button" className="btn btn--outline btn--sm" onClick={load} disabled={busy}>
          ⟳ Refresh
        </button>
      </div>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`tab ${tab === t.id ? 'is-active' : ''}`} onClick={() => setTab(t.id)}>
            <span aria-hidden="true">{t.icon}</span> {t.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && totals ? (
        <>
          <div className="stats-row">
            <div className="card stat-card">
              <span className="stat-card__value">{totals.items}</span>
              <span className="muted small">Total listings</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--ok">{totals.claimed}</span>
              <span className="muted small">Returned / claimed</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--warn">{totals.pendingClaims}</span>
              <span className="muted small">Pending claims</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--brand">{totals.verifiedClaims}</span>
              <span className="muted small">Fully verified claims</span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value">{totals.users}</span>
              <span className="muted small">
                Users ({totals.activeUsers} active)
              </span>
            </div>
            <div className="card stat-card">
              <span className="stat-card__value stat-card__value--info">{totals.claims}</span>
              <span className="muted small">Claims submitted</span>
            </div>
          </div>

          <div className="dash-grid">
            <section className="card">
              <h3>Listings by category</h3>
              <div className="stack">
                {(stats.byCategory || []).map((c) => (
                  <Bar key={c.category} label={c.category} value={c.count} total={maxCategory} />
                ))}
              </div>
            </section>

            <section className="card">
              <h3>Status & type breakdown</h3>
              <div className="stack">
                {(stats.byType || []).map((t) => (
                  <Bar
                    key={t.type}
                    label={t.type === 'lost' ? 'Lost reports' : 'Found reports'}
                    value={t.count}
                    total={totals.items}
                    tone={t.type === 'lost' ? 'danger' : 'ok'}
                  />
                ))}
                {(stats.byStatus || []).map((s) => (
                  <Bar key={s.status} label={STATUS_LABELS[s.status] || s.status} value={s.count} total={totals.items} tone="info" />
                ))}
              </div>
            </section>
          </div>

          <div className="dash-grid">
            <section className="card">
              <h3>Recent claim activity</h3>
              {stats.recentClaims?.length ? (
                <ul className="mini-list">
                  {stats.recentClaims.map((c) => (
                    <li key={c.id}>
                      <Badge tone={c.status === 'approved' ? 'ok' : c.status === 'rejected' ? 'danger' : 'warn'}>
                        {c.status}
                      </Badge>
                      <span className="mini-list__title">
                        {c.claimant_name} claimed “{c.item_title}”
                      </span>
                      <span className="muted tiny">{timeAgo(c.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="📭" title="No claims yet" />
              )}
            </section>

            <section className="card">
              <h3>Most active reporters</h3>
              <ul className="mini-list">
                {(stats.topReporters || []).map((u) => (
                  <li key={u.id}>
                    <span className="avatar avatar--xs">{initials(u.name)}</span>
                    <span className="mini-list__title">{u.name}</span>
                    <Badge tone="muted">{u.reports} reports</Badge>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : null}

      {tab === 'users' ? (
        <section className="card">
          <div className="section__head section__head--tight">
            <h3>Members ({users.length})</h3>
            <input
              className="input input--sm"
              placeholder="Search name or email…"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
            />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Reports</th>
                  <th>Claims</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="cell-user">
                        <span className="avatar avatar--xs">{initials(u.name)}</span>
                        <div>
                          <strong>{u.name}</strong>
                          <div className="muted tiny">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select
                        className="input input--xs"
                        value={u.role}
                        disabled={busy}
                        onChange={(e) => patchUser(u.id, { role: e.target.value })}
                      >
                        <option value="student">student</option>
                        <option value="staff">staff</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>{u.reports}</td>
                    <td>{u.claims}</td>
                    <td>
                      <Badge tone={u.isActive ? 'ok' : 'danger'}>{u.isActive ? 'active' : 'disabled'}</Badge>
                    </td>
                    <td className="muted tiny">{formatDateTime(u.createdAt)}</td>
                    <td>
                      <div className="row gap-xs">
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled={busy}
                          onClick={() => patchUser(u.id, { isActive: !u.isActive })}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button type="button" className="btn btn--ghost btn--sm btn--danger-text" disabled={busy} onClick={() => deleteUser(u)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === 'items' ? (
        <section className="card">
          <div className="section__head section__head--tight">
            <h3>Listings ({items.length})</h3>
            <div className="row gap-sm">
              <input
                className="input input--sm"
                placeholder="Search title…"
                value={itemQuery}
                onChange={(e) => setItemQuery(e.target.value)}
              />
              <select className="input input--sm" value={itemStatus} onChange={(e) => setItemStatus(e.target.value)}>
                <option value="all">All statuses</option>
                {Object.entries(STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Listing</th>
                  <th>Type</th>
                  <th>Reporter</th>
                  <th>Claims</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link to={`/items/${item.id}`}>
                        <strong>{item.title}</strong>
                      </Link>
                      <div className="muted tiny">
                        {item.location} · {timeAgo(item.createdAt)}
                      </div>
                    </td>
                    <td>
                      <Badge tone={item.type}>{item.type}</Badge>
                    </td>
                    <td className="muted tiny">{item.owner.name}</td>
                    <td>
                      {item.claimCount}
                      {item.pendingClaims ? <span className="muted tiny"> ({item.pendingClaims} pending)</span> : null}
                    </td>
                    <td>
                      <select
                        className="input input--xs"
                        value={item.status}
                        disabled={busy}
                        onChange={(e) => patchItem(item.id, e.target.value)}
                      >
                        {Object.entries(STATUS_LABELS).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button type="button" className="btn btn--ghost btn--sm btn--danger-text" disabled={busy} onClick={() => deleteItem(item)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === 'broadcast' ? (
        <section className="card form narrow-card">
          <h3>Send an announcement</h3>
          <p className="muted small">
            Delivered instantly as an in-app notification to every active member.
          </p>
          <form onSubmit={sendAnnouncement} className="stack">
            <Field label="Title" required>
              <input
                className="input"
                value={announce.title}
                onChange={(e) => setAnnounce({ ...announce, title: e.target.value })}
                placeholder="e.g. Lost & found desk moves to Admin Block"
              />
            </Field>
            <Field label="Message">
              <textarea
                className="input"
                rows={4}
                value={announce.body}
                onChange={(e) => setAnnounce({ ...announce, body: e.target.value })}
                placeholder="Add the details…"
              />
            </Field>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              📣 Broadcast to all users
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}

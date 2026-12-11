import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, EmptyState, PageLoader, useToast } from '../components/ui.jsx';
import { timeAgo } from '../constants.js';

const KIND_TONES = {
  success: 'ok',
  claim: 'info',
  warning: 'warn',
  announcement: 'brand',
  info: 'muted',
};

const KIND_ICONS = {
  success: '🎉',
  claim: '📨',
  warning: '⚠️',
  announcement: '📣',
  info: '🔔',
};

export default function Notifications() {
  const toast = useToast();
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get('/api/notifications'));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (n) => {
    if (n.isRead) return;
    try {
      await api.post(`/api/notifications/${n.id}/read`);
      setData((prev) => ({
        unread: Math.max(0, prev.unread - 1),
        notifications: prev.notifications.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)),
      }));
    } catch (e) {
      toast.error(e.message);
    }
  };

  const markAll = async () => {
    try {
      await api.post('/api/notifications/read-all');
      setData((prev) => ({
        unread: 0,
        notifications: prev.notifications.map((x) => ({ ...x, isRead: true })),
      }));
      toast.success('All notifications marked as read.');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const remove = async (n) => {
    try {
      await api.del(`/api/notifications/${n.id}`);
      setData((prev) => ({
        unread: n.isRead ? prev.unread : Math.max(0, prev.unread - 1),
        notifications: prev.notifications.filter((x) => x.id !== n.id),
      }));
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (loading) return <PageLoader label="Loading notifications…" />;

  return (
    <div className="container section narrow">
      <div className="page-head">
        <div>
          <h1>🔔 Notifications</h1>
          <p className="muted">
            {data.unread ? `${data.unread} unread` : 'You are all caught up'} · {data.notifications.length} total
          </p>
        </div>
        {data.unread ? (
          <button type="button" className="btn btn--outline btn--sm" onClick={markAll}>
            Mark all as read
          </button>
        ) : null}
      </div>

      {data.notifications.length ? (
        <div className="stack">
          {data.notifications.map((n) => (
            <article key={n.id} className={`card notif ${n.isRead ? '' : 'notif--unread'}`} onClick={() => markRead(n)}>
              <span className="notif__icon" aria-hidden="true">
                {KIND_ICONS[n.kind] || '🔔'}
              </span>
              <div className="notif__body">
                <div className="notif__head">
                  <strong>{n.title}</strong>
                  <Badge tone={KIND_TONES[n.kind] || 'muted'}>{n.kind}</Badge>
                </div>
                {n.body ? <p className="muted small">{n.body}</p> : null}
                <div className="row gap-sm">
                  {n.link ? (
                    <Link className="link" to={n.link}>
                      View details →
                    </Link>
                  ) : null}
                  <span className="muted tiny">{timeAgo(n.createdAt)}</span>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Dismiss notification"
                onClick={(e) => {
                  e.stopPropagation();
                  remove(n);
                }}
              >
                ✕
              </button>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon="🔔" title="No notifications yet">
          Claim updates, approvals and campus announcements will appear here.
        </EmptyState>
      )}
    </div>
  );
}

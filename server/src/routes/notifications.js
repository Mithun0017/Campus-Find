import { Router } from 'express';
import { execute, insert, many, one } from '../db.js';
import { asyncHandler, notFound } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function shape(row) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body || '',
    link: row.link || null,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const rows = many(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
      req.user.id,
      limit,
    );
    const unread = one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', req.user.id).n;
    res.json({ notifications: rows.map(shape), unread });
  }),
);

router.post(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = one('SELECT * FROM notifications WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
    if (!row) throw notFound('Notification not found');
    execute('UPDATE notifications SET is_read = 1 WHERE id = ?', row.id);
    res.json({ ok: true });
  }),
);

router.post(
  '/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const changed = execute('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', req.user.id);
    res.json({ ok: true, marked: changed });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = one('SELECT * FROM notifications WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
    if (!row) throw notFound('Notification not found');
    execute('DELETE FROM notifications WHERE id = ?', row.id);
    res.json({ ok: true });
  }),
);

router.get(
  '/count',
  requireAuth,
  asyncHandler(async (req, res) => {
    const unread = one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', req.user.id).n;
    res.json({ unread });
  }),
);

export default router;

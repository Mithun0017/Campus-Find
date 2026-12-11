import { Router } from 'express';
import { execute, insert, many, nowIso, one } from '../db.js';
import { asyncHandler, badRequest, conflict, notFound } from '../lib/http.js';
import { notify } from '../lib/notify.js';
import { serializeItem } from '../lib/serialize.js';
import { ITEM_STATUSES } from '../lib/util.js';
import { publicUser, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const ITEM_SELECT = `
  SELECT i.*, u.name AS owner_name, u.department AS owner_department, u.role AS owner_role,
         (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS claim_count,
         (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.status = 'pending') AS pending_claim_count
    FROM items i JOIN users u ON u.id = i.user_id`;

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const scalar = (sql, ...p) => one(sql, ...p).n;
    const byCategory = many(
      'SELECT category, COUNT(*) AS count FROM items GROUP BY category ORDER BY count DESC',
    );
    const byType = many('SELECT type, COUNT(*) AS count FROM items GROUP BY type');
    const byStatus = many('SELECT status, COUNT(*) AS count FROM items GROUP BY status');
    const recentClaims = many(
      `SELECT c.id, c.status, c.created_at, c.verification_score, i.title AS item_title, u.name AS claimant_name
         FROM claims c JOIN items i ON i.id = c.item_id JOIN users u ON u.id = c.claimant_id
        ORDER BY c.created_at DESC LIMIT 8`,
    );
    const topReporters = many(
      `SELECT u.id, u.name, u.role, COUNT(i.id) AS reports
         FROM users u LEFT JOIN items i ON i.user_id = u.id
        GROUP BY u.id ORDER BY reports DESC, u.name LIMIT 6`,
    );

    res.json({
      totals: {
        users: scalar('SELECT COUNT(*) AS n FROM users'),
        activeUsers: scalar('SELECT COUNT(*) AS n FROM users WHERE is_active = 1'),
        items: scalar('SELECT COUNT(*) AS n FROM items'),
        lost: scalar("SELECT COUNT(*) AS n FROM items WHERE type = 'lost'"),
        found: scalar("SELECT COUNT(*) AS n FROM items WHERE type = 'found'"),
        open: scalar("SELECT COUNT(*) AS n FROM items WHERE status = 'open'"),
        claimed: scalar("SELECT COUNT(*) AS n FROM items WHERE status IN ('claimed','resolved')"),
        claims: scalar('SELECT COUNT(*) AS n FROM claims'),
        pendingClaims: scalar("SELECT COUNT(*) AS n FROM claims WHERE status = 'pending'"),
        approvedClaims: scalar("SELECT COUNT(*) AS n FROM claims WHERE status = 'approved'"),
        verifiedClaims: scalar('SELECT COUNT(*) AS n FROM claims WHERE verification_passed = 1'),
        notifications: scalar('SELECT COUNT(*) AS n FROM notifications'),
      },
      byCategory,
      byType,
      byStatus,
      recentClaims,
      topReporters,
    });
  }),
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = req.query.q ? `%${String(req.query.q).trim().toLowerCase()}%` : null;
    const rows = q
      ? many(
          'SELECT * FROM users WHERE lower(name) LIKE ? OR lower(email) LIKE ? ORDER BY created_at DESC',
          q,
          q,
        )
      : many('SELECT * FROM users ORDER BY created_at DESC');

    const users = rows.map((u) => ({
      ...publicUser(u),
      reports: one('SELECT COUNT(*) AS n FROM items WHERE user_id = ?', u.id).n,
      claims: one('SELECT COUNT(*) AS n FROM claims WHERE claimant_id = ?', u.id).n,
    }));
    res.json({ users });
  }),
);

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const target = one('SELECT * FROM users WHERE id = ?', Number(req.params.id));
    if (!target) throw notFound('User not found');
    const body = req.body || {};

    if (body.role && !['student', 'staff', 'admin'].includes(String(body.role))) {
      throw badRequest('Invalid role');
    }
    if (target.id === req.user.id && body.role && body.role !== 'admin') {
      throw conflict('You cannot remove your own admin role');
    }
    if (target.id === req.user.id && body.isActive === false) {
      throw conflict('You cannot deactivate your own account');
    }

    execute(
      'UPDATE users SET name = ?, role = ?, department = ?, phone = ?, is_active = ? WHERE id = ?',
      body.name !== undefined ? String(body.name).trim() : target.name,
      body.role !== undefined ? String(body.role) : target.role,
      body.department !== undefined ? String(body.department || '').trim() || null : target.department,
      body.phone !== undefined ? String(body.phone || '').trim() || null : target.phone,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : target.is_active,
      target.id,
    );

    if (body.isActive === false && target.is_active) {
      notify(target.id, { kind: 'warning', title: 'Account deactivated', body: 'An administrator has deactivated your account.' });
    }

    res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', target.id)) });
  }),
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const target = one('SELECT * FROM users WHERE id = ?', Number(req.params.id));
    if (!target) throw notFound('User not found');
    if (target.id === req.user.id) throw conflict('You cannot delete your own account');
    execute('DELETE FROM users WHERE id = ?', target.id);
    res.json({ ok: true, deletedId: target.id });
  }),
);

router.get(
  '/items',
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.status && ITEM_STATUSES.includes(String(req.query.status))) {
      where.push('i.status = ?');
      params.push(String(req.query.status));
    }
    if (req.query.q) {
      where.push('(lower(i.title) LIKE ? OR lower(i.description) LIKE ?)');
      const needle = `%${String(req.query.q).trim().toLowerCase()}%`;
      params.push(needle, needle);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = many(`${ITEM_SELECT} ${whereSql} ORDER BY i.created_at DESC LIMIT 200`, ...params);
    res.json({ items: rows.map((row) => serializeItem(row, { viewer: req.user })) });
  }),
);

router.patch(
  '/items/:id',
  asyncHandler(async (req, res) => {
    const item = one('SELECT * FROM items WHERE id = ?', Number(req.params.id));
    if (!item) throw notFound('Item not found');
    const status = req.body?.status ? String(req.body.status) : item.status;
    if (!ITEM_STATUSES.includes(status)) throw badRequest('Invalid status');
    execute('UPDATE items SET status = ?, updated_at = ? WHERE id = ?', status, nowIso(), item.id);

    notify(item.user_id, {
      kind: 'warning',
      title: 'Your listing was updated by an administrator',
      body: `"${item.title}" is now marked as ${status}.`,
      link: `/items/${item.id}`,
    });

    res.json({ item: serializeItem(one(`${ITEM_SELECT} WHERE i.id = ?`, item.id), { viewer: req.user }) });
  }),
);

router.delete(
  '/items/:id',
  asyncHandler(async (req, res) => {
    const item = one('SELECT * FROM items WHERE id = ?', Number(req.params.id));
    if (!item) throw notFound('Item not found');
    execute('DELETE FROM items WHERE id = ?', item.id);
    notify(item.user_id, {
      kind: 'warning',
      title: 'A listing was removed by an administrator',
      body: `"${item.title}" has been removed for violating campus policy.`,
    });
    res.json({ ok: true, deletedId: item.id });
  }),
);

router.post(
  '/announce',
  asyncHandler(async (req, res) => {
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    if (!title) throw badRequest('Title is required');
    const users = many('SELECT id FROM users WHERE is_active = 1');
    for (const u of users) {
      insert(
        'INSERT INTO notifications (user_id, kind, title, body) VALUES (?, ?, ?, ?)',
        u.id,
        'announcement',
        title,
        body || null,
      );
    }
    res.status(201).json({ ok: true, delivered: users.length });
  }),
);

export default router;

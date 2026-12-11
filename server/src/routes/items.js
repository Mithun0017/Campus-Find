import { Router } from 'express';
import { db, execute, insert, many, nowIso, one } from '../db.js';
import { asyncHandler, badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { findMatches } from '../lib/match.js';
import { serializeItem } from '../lib/serialize.js';
import { CATEGORIES, ITEM_STATUSES, LOCATIONS, clampInt, hashAnswer, requireFields } from '../lib/util.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const ITEM_SELECT = `
  SELECT i.*,
         u.name       AS owner_name,
         u.department AS owner_department,
         u.role       AS owner_role,
         (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS claim_count,
         (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.status = 'pending') AS pending_claim_count
    FROM items i
    JOIN users u ON u.id = i.user_id`;

const SORTS = {
  newest: 'i.created_at DESC',
  oldest: 'i.created_at ASC',
  recent: 'i.date_occurred DESC',
  oldest_event: 'i.date_occurred ASC',
  most_claims: 'claim_count DESC, i.created_at DESC',
  title: 'i.title COLLATE NOCASE ASC',
};

router.get(
  '/metadata',
  asyncHandler(async (_req, res) => {
    res.json({
      categories: CATEGORIES,
      locations: LOCATIONS,
      statuses: ITEM_STATUSES,
      types: ['lost', 'found'],
      stats: {
        total: one("SELECT COUNT(*) AS n FROM items").n,
        lost: one("SELECT COUNT(*) AS n FROM items WHERE type = 'lost'").n,
        found: one("SELECT COUNT(*) AS n FROM items WHERE type = 'found'").n,
        resolved: one("SELECT COUNT(*) AS n FROM items WHERE status IN ('claimed','resolved')").n,
        open: one("SELECT COUNT(*) AS n FROM items WHERE status = 'open'").n,
        users: one('SELECT COUNT(*) AS n FROM users').n,
      },
    });
  }),
);

/** Public, filterable, paginated listing. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      q,
      type,
      category,
      location,
      status,
      from,
      to,
      ownerId,
      sort = 'newest',
    } = req.query;

    const where = [];
    const params = [];

    if (q && String(q).trim()) {
      const needle = `%${String(q).trim().toLowerCase()}%`;
      where.push('(lower(i.title) LIKE ? OR lower(i.description) LIKE ? OR lower(i.location) LIKE ? OR lower(i.color) LIKE ?)');
      params.push(needle, needle, needle, needle);
    }
    if (type && ['lost', 'found'].includes(String(type))) {
      where.push('i.type = ?');
      params.push(String(type));
    }
    if (category) {
      where.push('i.category = ?');
      params.push(String(category));
    }
    if (location) {
      where.push('i.location = ?');
      params.push(String(location));
    }
    if (status && ITEM_STATUSES.includes(String(status))) {
      where.push('i.status = ?');
      params.push(String(status));
    } else if (!status) {
      where.push("i.status != 'closed'");
    }
    if (from) {
      where.push('date(i.date_occurred) >= date(?)');
      params.push(String(from));
    }
    if (to) {
      where.push('date(i.date_occurred) <= date(?)');
      params.push(String(to));
    }
    if (ownerId) {
      where.push('i.user_id = ?');
      params.push(Number(ownerId));
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderBy = SORTS[String(sort)] || SORTS.newest;

    const page = clampInt(req.query.page, 1, 10_000, 1);
    const limit = clampInt(req.query.limit, 1, 60, 12);
    const offset = (page - 1) * limit;

    const total = one(`SELECT COUNT(*) AS n FROM items i ${whereSql}`, ...params).n;
    const rows = many(
      `${ITEM_SELECT} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      ...params,
      limit,
      offset,
    );

    res.json({
      items: rows.map((row) => serializeItem(row, { viewer: req.user })),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: offset + rows.length < total,
    });
  }),
);

/** Items reported by the signed-in user. */
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = many(`${ITEM_SELECT} WHERE i.user_id = ? ORDER BY i.created_at DESC`, req.user.id);
    const items = rows.map((row) => serializeItem(row, { viewer: req.user }));
    const counts = {
      total: items.length,
      lost: items.filter((i) => i.type === 'lost').length,
      found: items.filter((i) => i.type === 'found').length,
      open: items.filter((i) => i.status === 'open').length,
      pendingClaims: items.reduce((n, i) => n + i.pendingClaims, 0),
    };
    res.json({ items, counts });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const row = one(`${ITEM_SELECT} WHERE i.id = ?`, Number(req.params.id));
    if (!row) throw notFound('Item not found');
    if (row.status === 'closed' && !(req.user && (req.user.role === 'admin' || req.user.id === row.user_id))) {
      throw notFound('Item not found');
    }
    res.json({ item: serializeItem(row, { viewer: req.user }) });
  }),
);

/** Smart matches: likely counterparts for this item. */
router.get(
  '/:id/matches',
  asyncHandler(async (req, res) => {
    const row = one(`${ITEM_SELECT} WHERE i.id = ?`, Number(req.params.id));
    if (!row) throw notFound('Item not found');
    res.json({ matches: findMatches(row, 5) });
  }),
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ['type', 'title', 'description', 'category', 'location', 'dateOccurred']);

    const type = String(body.type).toLowerCase();
    if (!['lost', 'found'].includes(type)) throw badRequest("type must be 'lost' or 'found'");

    const answers = Array.isArray(body.verificationQuestions) ? body.verificationQuestions : [];
    const questions = answers
      .map((q, index) => ({
        question: String(q?.question ?? '').trim(),
        answer: String(q?.answer ?? '').trim(),
        position: index,
      }))
      .filter((q) => q.question && q.answer)
      .slice(0, 5);

    const id = insert(
      `INSERT INTO items (user_id, type, title, description, category, color, location, date_occurred, image_url, contact)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      req.user.id,
      type,
      String(body.title).trim(),
      String(body.description).trim(),
      String(body.category).trim(),
      body.color ? String(body.color).trim() : null,
      String(body.location).trim(),
      String(body.dateOccurred).trim(),
      body.imageUrl ? String(body.imageUrl).trim() : null,
      body.contact ? String(body.contact).trim() : null,
    );

    for (const q of questions) {
      insert(
        'INSERT INTO verification_questions (item_id, question, answer_hash, answer_text, position) VALUES (?, ?, ?, ?, ?)',
        id,
        q.question,
        hashAnswer(q.answer, `item-${id}`),
        q.answer,
        q.position,
      );
    }

    const row = one(`${ITEM_SELECT} WHERE i.id = ?`, id);
    res.status(201).json({
      item: serializeItem(row, { viewer: req.user }),
      matches: findMatches(row, 4),
    });
  }),
);

async function loadOwnedItem(req) {
  const row = one('SELECT * FROM items WHERE id = ?', Number(req.params.id));
  if (!row) throw notFound('Item not found');
  const isOwner = req.user.id === row.user_id;
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) throw forbidden('Only the reporter can edit this item');
  return row;
}

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await loadOwnedItem(req);
    const body = req.body || {};

    const status = body.status ? String(body.status) : existing.status;
    if (!ITEM_STATUSES.includes(status)) throw badRequest('Invalid status');

    execute(
      `UPDATE items SET title = ?, description = ?, category = ?, color = ?, location = ?,
              date_occurred = ?, image_url = ?, contact = ?, status = ?, updated_at = ?
        WHERE id = ?`,
      body.title !== undefined ? String(body.title).trim() : existing.title,
      body.description !== undefined ? String(body.description).trim() : existing.description,
      body.category !== undefined ? String(body.category).trim() : existing.category,
      body.color !== undefined ? String(body.color || '').trim() || null : existing.color,
      body.location !== undefined ? String(body.location).trim() : existing.location,
      body.dateOccurred !== undefined ? String(body.dateOccurred).trim() : existing.date_occurred,
      body.imageUrl !== undefined ? String(body.imageUrl || '').trim() || null : existing.image_url,
      body.contact !== undefined ? String(body.contact || '').trim() || null : existing.contact,
      status,
      nowIso(),
      existing.id,
    );

    if (Array.isArray(body.verificationQuestions)) {
      db.prepare('DELETE FROM verification_questions WHERE item_id = ?').run(existing.id);
      body.verificationQuestions
        .map((q, index) => ({
          question: String(q?.question ?? '').trim(),
          answer: String(q?.answer ?? '').trim(),
          position: index,
        }))
        .filter((q) => q.question && q.answer)
        .slice(0, 5)
        .forEach((q) =>
          insert(
            'INSERT INTO verification_questions (item_id, question, answer_hash, answer_text, position) VALUES (?, ?, ?, ?, ?)',
            existing.id,
            q.question,
            hashAnswer(q.answer, `item-${existing.id}`),
            q.answer,
            q.position,
          ),
        );
    }

    res.json({ item: serializeItem(one(`${ITEM_SELECT} WHERE i.id = ?`, existing.id), { viewer: req.user }) });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await loadOwnedItem(req);
    const pending = one(
      "SELECT COUNT(*) AS n FROM claims WHERE item_id = ? AND status = 'pending'",
      existing.id,
    ).n;
    if (pending > 0 && req.user.role !== 'admin') {
      throw conflict('Resolve the pending claims on this item before deleting it');
    }
    execute('DELETE FROM items WHERE id = ?', existing.id);
    res.json({ ok: true, deletedId: existing.id });
  }),
);

export default router;

import { Router } from 'express';
import { execute, insert, many, nowIso, one } from '../db.js';
import { asyncHandler, badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { notify } from '../lib/notify.js';
import { serializeClaim } from '../lib/serialize.js';
import { answerMatches } from '../lib/util.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const CLAIM_SELECT = `
  SELECT c.*,
         u.name AS claimant_name, u.email AS claimant_email,
         u.phone AS claimant_phone, u.department AS claimant_department,
         i.title AS item_title, i.type AS item_type, i.status AS item_status, i.user_id AS item_owner_id
    FROM claims c
    JOIN users u ON u.id = c.claimant_id
    JOIN items i ON i.id = c.item_id`;

function hydrate(row, viewer) {
  const item = {
    id: row.item_id,
    title: row.item_title,
    type: row.item_type,
    status: row.item_status,
    user_id: row.item_owner_id,
  };
  const claimant = {
    id: row.claimant_id,
    name: row.claimant_name,
    email: row.claimant_email,
    phone: row.claimant_phone,
    department: row.claimant_department,
  };
  return serializeClaim(row, { viewer, item, claimant });
}

/** Claims the signed-in user submitted on other people's items. */
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = many(`${CLAIM_SELECT} WHERE c.claimant_id = ? ORDER BY c.created_at DESC`, req.user.id);
    res.json({ claims: rows.map((r) => hydrate(r, req.user)) });
  }),
);

/** Claims received on items the signed-in user reported. */
router.get(
  '/received',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = many(`${CLAIM_SELECT} WHERE i.user_id = ? ORDER BY (c.status = 'pending') DESC, c.created_at DESC`, req.user.id);
    res.json({ claims: rows.map((r) => hydrate(r, req.user)) });
  }),
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = one(`${CLAIM_SELECT} WHERE c.id = ?`, Number(req.params.id));
    if (!row) throw notFound('Claim not found');
    const allowed =
      req.user.role === 'admin' || req.user.id === row.claimant_id || req.user.id === row.item_owner_id;
    if (!allowed) throw forbidden('You cannot view this claim');
    res.json({ claim: hydrate(row, req.user) });
  }),
);

/**
 * Submit a claim with ownership-verification answers.
 * The verifier scores each answer against the finder's secret key and stores
 * the result so the finder can make an informed decision.
 */
router.post(
  '/items/:itemId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const itemId = Number(req.params.itemId);
    const item = one('SELECT * FROM items WHERE id = ?', itemId);
    if (!item) throw notFound('Item not found');
    if (item.status !== 'open') throw conflict('This item is no longer open for claims');
    if (item.user_id === req.user.id) throw conflict('You cannot claim an item you reported yourself');

    const existing = one(
      "SELECT id FROM claims WHERE item_id = ? AND claimant_id = ? AND status IN ('pending','approved')",
      itemId,
      req.user.id,
    );
    if (existing) throw conflict('You already have an active claim on this item');

    const questions = many(
      'SELECT id, question, answer_text FROM verification_questions WHERE item_id = ? ORDER BY position, id',
      itemId,
    );

    const submitted = Array.isArray(req.body?.answers) ? req.body.answers : [];
    let correct = 0;
    const answers = questions.map((q) => {
      const match = submitted.find((a) => Number(a?.questionId) === Number(q.id));
      const given = String(match?.answer ?? '');
      const ok = answerMatches(given, q.answer_text);
      if (ok) correct += 1;
      return {
        questionId: q.id,
        question: q.question,
        answer: given,
        correct: ok,
      };
    });

    const total = questions.length;
    const score = total ? Math.round((correct / total) * 100) : 0;
    const passed = total > 0 && correct === total;

    const claimId = insert(
      `INSERT INTO claims (item_id, claimant_id, message, answers, verification_score,
                           questions_total, questions_correct, verification_passed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      itemId,
      req.user.id,
      req.body?.message ? String(req.body.message).trim() : null,
      JSON.stringify(answers),
      score,
      total,
      correct,
      passed ? 1 : 0,
    );

    notify(item.user_id, {
      kind: 'claim',
      title: passed ? 'Ownership verified — claim awaiting your approval' : 'New claim on your item',
      body: total
        ? `${req.user.name} answered ${correct}/${total} verification questions correctly on "${item.title}".`
        : `${req.user.name} wants to claim "${item.title}".`,
      link: `/items/${itemId}`,
    });

    const row = one(`${CLAIM_SELECT} WHERE c.id = ?`, claimId);
    res.status(201).json({ claim: hydrate(row, req.user) });
  }),
);

function loadDecidable(req) {
  const claim = one('SELECT * FROM claims WHERE id = ?', Number(req.params.id));
  if (!claim) throw notFound('Claim not found');
  const item = one('SELECT * FROM items WHERE id = ?', claim.item_id);
  if (!item) throw notFound('Item not found');
  const isOwner = item.user_id === req.user.id;
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) throw forbidden('Only the item reporter can decide this claim');
  if (claim.status !== 'pending') throw conflict(`This claim was already ${claim.status}`);
  return { claim, item };
}

router.post(
  '/:id/approve',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { claim, item } = loadDecidable(req);
    const note = req.body?.note ? String(req.body.note).trim() : null;

    execute(
      "UPDATE claims SET status = 'approved', decided_at = ?, decided_by = ?, decision_note = ? WHERE id = ?",
      nowIso(),
      req.user.id,
      note,
      claim.id,
    );
    execute("UPDATE items SET status = 'claimed', updated_at = ? WHERE id = ?", nowIso(), item.id);

    // Auto-reject the competing claims so the queue stays clean.
    const others = many(
      "SELECT c.id, c.claimant_id FROM claims c WHERE c.item_id = ? AND c.id != ? AND c.status = 'pending'",
      item.id,
      claim.id,
    );
    for (const other of others) {
      execute(
        "UPDATE claims SET status = 'rejected', decided_at = ?, decided_by = ?, decision_note = ? WHERE id = ?",
        nowIso(),
        req.user.id,
        'Another claim was approved for this item',
        other.id,
      );
      notify(other.claimant_id, {
        kind: 'claim',
        title: 'Claim not successful',
        body: `"${item.title}" was returned to a different claimant.`,
        link: `/items/${item.id}`,
      });
    }

    notify(claim.claimant_id, {
      kind: 'success',
      title: 'Claim approved 🎉',
      body: `Your claim for "${item.title}" was approved. Arrange pickup with the reporter.`,
      link: `/items/${item.id}`,
    });

    const row = one(`${CLAIM_SELECT} WHERE c.id = ?`, claim.id);
    res.json({ claim: hydrate(row, req.user), autoRejected: others.length });
  }),
);

router.post(
  '/:id/reject',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { claim, item } = loadDecidable(req);
    const note = req.body?.note ? String(req.body.note).trim() : null;

    execute(
      "UPDATE claims SET status = 'rejected', decided_at = ?, decided_by = ?, decision_note = ? WHERE id = ?",
      nowIso(),
      req.user.id,
      note,
      claim.id,
    );

    notify(claim.claimant_id, {
      kind: 'claim',
      title: 'Claim rejected',
      body: note ? `Reason: ${note}` : `Your claim for "${item.title}" was not verified by the reporter.`,
      link: `/items/${item.id}`,
    });

    const row = one(`${CLAIM_SELECT} WHERE c.id = ?`, claim.id);
    res.json({ claim: hydrate(row, req.user) });
  }),
);

router.post(
  '/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const claim = one('SELECT * FROM claims WHERE id = ?', Number(req.params.id));
    if (!claim) throw notFound('Claim not found');
    if (claim.claimant_id !== req.user.id && req.user.role !== 'admin') {
      throw forbidden('You can only cancel your own claim');
    }
    if (claim.status !== 'pending') throw conflict(`This claim was already ${claim.status}`);
    execute(
      "UPDATE claims SET status = 'cancelled', decided_at = ? WHERE id = ?",
      nowIso(),
      claim.id,
    );
    const row = one(`${CLAIM_SELECT} WHERE c.id = ?`, claim.id);
    res.json({ claim: hydrate(row, req.user) });
  }),
);

export default router;

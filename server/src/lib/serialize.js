import { many } from '../db.js';

export function serializeUser(row, { includeEmail = false } = {}) {
  if (!row) return null;
  const out = {
    id: row.id,
    name: row.name,
    role: row.role,
    department: row.department || null,
  };
  if (includeEmail) {
    out.email = row.email;
    out.phone = row.phone || null;
    out.isActive = Boolean(row.is_active);
    out.createdAt = row.created_at;
  }
  return out;
}

export function itemQuestions(itemId, { revealAnswers = false } = {}) {
  const rows = many(
    'SELECT id, item_id, question, answer_text, position FROM verification_questions WHERE item_id = ? ORDER BY position, id',
    itemId,
  );
  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    position: r.position,
    ...(revealAnswers ? { answer: r.answer_text } : {}),
  }));
}

export function serializeItem(row, { viewer = null, questions = null } = {}) {
  if (!row) return null;
  const isOwner = viewer && Number(viewer.id) === Number(row.user_id);
  const isAdmin = viewer && viewer.role === 'admin';
  const reveal = Boolean(isOwner || isAdmin);

  const qs =
    questions ??
    itemQuestions(row.id, { revealAnswers: reveal });

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    category: row.category,
    color: row.color || null,
    location: row.location,
    dateOccurred: row.date_occurred,
    imageUrl: row.image_url || null,
    status: row.status,
    contact: reveal ? row.contact || null : null,
    hasContact: Boolean(row.contact),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    owner: {
      id: row.user_id,
      name: row.owner_name ?? row.name ?? null,
      department: row.owner_department ?? row.department ?? null,
      role: row.owner_role ?? row.role ?? null,
    },
    isOwner: Boolean(isOwner),
    questionCount: qs.length,
    questions: qs,
    claimCount: Number(row.claim_count ?? 0),
    pendingClaims: Number(row.pending_claim_count ?? 0),
  };
}

export function serializeClaim(row, { viewer = null, item = null, claimant = null } = {}) {
  const isItemOwner = viewer && item && Number(viewer.id) === Number(item.user_id);
  const isAdmin = viewer && viewer.role === 'admin';
  const isClaimant = viewer && Number(viewer.id) === Number(row.claimant_id);
  const canSeeAnswers = Boolean(isItemOwner || isAdmin || isClaimant);

  let answers = [];
  try {
    answers = JSON.parse(row.answers || '[]');
  } catch {
    answers = [];
  }
  if (!canSeeAnswers) answers = answers.map((a) => ({ question: a.question, answer: null }));

  return {
    id: row.id,
    itemId: row.item_id,
    claimantId: row.claimant_id,
    message: row.message || '',
    answers,
    verificationScore: row.verification_score,
    questionsTotal: row.questions_total,
    questionsCorrect: row.questions_correct,
    verificationPassed: Boolean(row.verification_passed),
    status: row.status,
    decisionNote: row.decision_note || null,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
    claimant: claimant
      ? {
          id: claimant.id,
          name: claimant.name,
          email: isItemOwner || isAdmin ? claimant.email : null,
          phone: isItemOwner || isAdmin ? claimant.phone : null,
          department: claimant.department || null,
        }
      : null,
    item:
      item && !isItemOwner
        ? { id: item.id, title: item.title, type: item.type, status: item.status, ownerId: item.user_id }
        : item
          ? { id: item.id, title: item.title, type: item.type, status: item.status, ownerId: item.user_id }
          : null,
  };
}

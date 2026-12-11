import crypto from 'node:crypto';
import { ApiError } from './http.js';

export const CATEGORIES = [
  'Electronics',
  'ID Cards & Documents',
  'Keys',
  'Bags & Wallets',
  'Books & Stationery',
  'Clothing & Accessories',
  'Jewellery',
  'Sports Equipment',
  'Water Bottles & Flasks',
  'Other',
];

export const LOCATIONS = [
  'Central Library',
  'Cafeteria',
  'Lecture Hall Complex',
  'Computer Lab',
  'Science Block',
  'Sports Complex',
  'Hostel Block',
  'Parking Lot',
  'Admin Block',
  'Main Gate / Bus Stop',
  'Auditorium',
  'Other',
];

export const ITEM_STATUSES = ['open', 'claimed', 'resolved', 'closed'];

export function slug(value) {
  return String(value || '').trim();
}

/**
 * Normalise a free-text verification answer so that trivial differences
 * (case, punctuation, filler words) do not fail a genuine owner.
 */
export function normalizeAnswer(value) {
  if (value === null || value === undefined) return '';
  let s = String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  s = s.replace(/\b(the|a|an|is|are|was|were|of|on|in|at|to|my|it|its|this|that|and)\b/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

export function hashAnswer(value, salt = 'campus-find') {
  return crypto.createHash('sha256').update(`${salt}::${normalizeAnswer(value)}`).digest('hex');
}

/** Fuzzy-ish comparison used by the smart ownership verifier. */
export function answerMatches(input, key) {
  const a = normalizeAnswer(input);
  const b = normalizeAnswer(key);
  if (!a || !b) return false;
  if (a === b) return true;

  const ta = new Set(a.split(' ').filter(Boolean));
  const tb = new Set(b.split(' ').filter(Boolean));
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  const union = new Set([...ta, ...tb]).size;
  if (union && inter / union >= 0.8) return true;

  if (a.includes(b) || b.includes(a)) {
    const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    if (ratio >= 0.6) return true;
  }
  return false;
}

export function requireFields(body, fields) {
  const missing = fields.filter((f) => {
    const v = body?.[f];
    return v === undefined || v === null || String(v).trim() === '';
  });
  if (missing.length) {
    throw new ApiError(400, `Missing required field(s): ${missing.join(', ')}`);
  }
}

export function toBool(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

export function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

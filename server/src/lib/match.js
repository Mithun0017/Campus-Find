import { many } from '../db.js';
import { serializeItem } from './serialize.js';

const STOP = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'of', 'on', 'in', 'at', 'to', 'my', 'it', 'its', 'this',
  'that', 'and', 'with', 'for', 'has', 'have', 'had', 'near', 'by', 'lost', 'found', 'missing', 'please',
]);

function tokens(...parts) {
  return new Set(
    parts
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2 && !STOP.has(t)),
  );
}

function daysBetween(a, b) {
  const d1 = Date.parse(a);
  const d2 = Date.parse(b);
  if (Number.isNaN(d1) || Number.isNaN(d2)) return null;
  return Math.abs(d1 - d2) / 86_400_000;
}

/**
 * "Smart match" engine: given an item, score every open item of the opposite
 * type and return the strongest candidates. Combines category, location,
 * colour, textual overlap and date proximity.
 */
export function findMatches(item, limit = 5) {
  const opposite = item.type === 'lost' ? 'found' : 'lost';
  const pool = many(
    `SELECT i.*, u.name AS owner_name, u.department AS owner_department, u.role AS owner_role
       FROM items i JOIN users u ON u.id = i.user_id
      WHERE i.type = ? AND i.status = 'open' AND i.id != ?
      ORDER BY i.created_at DESC
      LIMIT 200`,
    opposite,
    item.id,
  );

  const base = tokens(item.title, item.description, item.color);
  const results = [];

  for (const candidate of pool) {
    let score = 0;
    const reasons = [];

    if (candidate.category === item.category) {
      score += 35;
      reasons.push('Same category');
    }
    if (candidate.location && item.location && candidate.location === item.location) {
      score += 22;
      reasons.push('Same location');
    }
    if (candidate.color && item.color) {
      const a = candidate.color.toLowerCase().trim();
      const b = item.color.toLowerCase().trim();
      if (a === b || a.includes(b) || b.includes(a)) {
        score += 12;
        reasons.push('Similar colour');
      }
    }

    const other = tokens(candidate.title, candidate.description, candidate.color);
    let inter = 0;
    for (const t of base) if (other.has(t)) inter++;
    const union = new Set([...base, ...other]).size;
    const overlap = union ? inter / union : 0;
    if (overlap > 0) {
      score += Math.round(overlap * 41);
      if (overlap >= 0.15) reasons.push('Matching keywords');
    }

    const days = daysBetween(candidate.date_occurred, item.date_occurred);
    if (days !== null && days <= 3) {
      score += 10;
      reasons.push('Close in time');
    }

    if (score >= 25) {
      results.push({
        item: serializeItem(candidate),
        score: Math.min(99, score),
        reasons: reasons.slice(0, 3),
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

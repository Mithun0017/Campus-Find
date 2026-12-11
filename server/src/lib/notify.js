import { insert } from '../db.js';

/** Fire-and-forget in-app notification. */
export function notify(userId, { title, body = null, link = null, kind = 'info' }) {
  if (!userId) return;
  insert(
    'INSERT INTO notifications (user_id, kind, title, body, link) VALUES (?, ?, ?, ?, ?)',
    userId,
    kind,
    title,
    body,
    link,
  );
}

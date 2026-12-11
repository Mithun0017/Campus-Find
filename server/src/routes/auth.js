import { Router } from 'express';
import * as bcryptNs from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { execute, insert, nowIso, one } from '../db.js';
import { asyncHandler, badRequest, conflict, notFound, unauthorized } from '../lib/http.js';
import { requireFields } from '../lib/util.js';
import { JWT_SECRET, publicUser, requireAuth, signToken } from '../middleware/auth.js';

const bcrypt = bcryptNs.default ?? bcryptNs;
const hashPassword = (plain) => (bcrypt.hashSync ? bcrypt.hashSync(plain, 10) : bcrypt.hash(plain, 10));
const checkPassword = (plain, hash) => (bcrypt.compareSync ? bcrypt.compareSync(plain, hash) : bcrypt.compare(plain, hash));

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

router.use(authLimiter);

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ['name', 'email', 'password']);

    const email = normalizeEmail(body.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw badRequest('Please provide a valid email address');
    if (String(body.password).length < 10) throw badRequest('Password must be at least 10 characters');

    if (one('SELECT id FROM users WHERE email = ?', email)) {
      throw conflict('An account with that email already exists');
    }

    const role = ['student', 'staff'].includes(String(body.role)) ? String(body.role) : 'student';

    const id = insert(
      'INSERT INTO users (name, email, password_hash, role, department, phone) VALUES (?, ?, ?, ?, ?, ?)',
      String(body.name).trim(),
      email,
      hashPassword(String(body.password)),
      role,
      body.department ? String(body.department).trim() : null,
      body.phone ? String(body.phone).trim() : null,
    );

    const user = one('SELECT * FROM users WHERE id = ?', id);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  }),
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ['email', 'password']);
    const user = one('SELECT * FROM users WHERE email = ?', normalizeEmail(body.email));

    if (!user || !checkPassword(String(body.password), user.password_hash)) {
      throw unauthorized('Incorrect email or password');
    }
    if (!user.is_active) throw unauthorized('This account has been deactivated. Contact an administrator.');

    res.json({ token: signToken(user), user: publicUser(user) });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: publicUser(req.user), jwtConfigured: Boolean(JWT_SECRET) });
  }),
);

router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const current = one('SELECT * FROM users WHERE id = ?', req.user.id);
    if (!current) throw notFound('Account not found');

    let passwordHash = current.password_hash;
    if (body.newPassword) {
      if (String(body.newPassword).length < 10) throw badRequest('New password must be at least 10 characters');
      if (!body.currentPassword || !checkPassword(String(body.currentPassword), current.password_hash)) {
        throw badRequest('Your current password is incorrect');
      }
      passwordHash = hashPassword(String(body.newPassword));
    }

    execute(
      `UPDATE users SET name = ?, department = ?, phone = ?, password_hash = ? WHERE id = ?`,
      body.name !== undefined ? String(body.name).trim() : current.name,
      body.department !== undefined ? String(body.department || '').trim() || null : current.department,
      body.phone !== undefined ? String(body.phone || '').trim() || null : current.phone,
      passwordHash,
      current.id,
    );

    res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', current.id)), updatedAt: nowIso() });
  }),
);

export default router;

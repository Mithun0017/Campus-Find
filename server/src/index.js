import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { migrate, UPLOAD_DIR, insert, one } from './db.js';
import * as bcryptNs from 'bcryptjs';
import { ApiError } from './lib/http.js';
import { attachUser } from './middleware/auth.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import claimRoutes from './routes/claims.js';
import itemRoutes from './routes/items.js';
import notificationRoutes from './routes/notifications.js';
import uploadRoutes from './routes/uploads.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);

migrate();

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required when NODE_ENV=production');
}

const bcrypt = bcryptNs.default ?? bcryptNs;
const adminEmail = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
const adminPassword = String(process.env.INITIAL_ADMIN_PASSWORD || '');
if (adminEmail && adminPassword) {
  if (!one('SELECT id FROM users WHERE email = ?', adminEmail)) {
    insert(
      'INSERT INTO users (name, email, password_hash, role, department) VALUES (?, ?, ?, ?, ?)',
      String(process.env.INITIAL_ADMIN_NAME || 'Administrator').trim(),
      adminEmail,
      bcrypt.hashSync(adminPassword, 12),
      'admin',
      'Administration',
    );
    console.log(`Initial administrator created: ${adminEmail}`);
  }
}

const app = express();
app.disable('x-powered-by');
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
const allowedOrigins = String(process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed'));
    },
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1h', fallthrough: true }));
app.use(attachUser);

const api = express.Router();
api.get('/health', (_req, res) => res.json({ ok: true, service: 'campus-find', time: new Date().toISOString() }));
api.use('/auth', authRoutes);
api.use('/items', itemRoutes);
api.use('/claims', claimRoutes);
api.use('/notifications', notificationRoutes);
api.use('/uploads', uploadRoutes);
api.use('/admin', adminRoutes);
api.use((_req, _res, next) => next(new ApiError(404, 'Unknown API endpoint')));
app.use('/api', api);

// In production serve the built React app from the same origin.
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
} else {
  app.get('/', (_req, res) =>
    res
      .status(200)
      .type('html')
      .send(
        `<h1>Campus Find API</h1><p>The API is running on port ${PORT}.</p><p>The React dev server normally runs on <a href="http://localhost:5173">http://localhost:5173</a>. Run <code>npm run build</code> to serve the UI from here.</p>`,
      ),
  );
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err instanceof ApiError ? err.status : err.status || 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    error: err.message || 'Internal server error',
    ...(err.details ? { details: err.details } : {}),
  });
});

app.listen(PORT, () => {
  console.log(`\n  Campus Find API  →  http://localhost:${PORT}`);
  console.log(`  Health check     →  http://localhost:${PORT}/api/health\n`);
});

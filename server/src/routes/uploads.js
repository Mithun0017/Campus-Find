import crypto from 'node:crypto';
import { Router } from 'express';
import { UPLOAD_DIR } from '../db.js';
import { asyncHandler, badRequest } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const ALLOWED = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Small dependency-free image upload endpoint.
 * The client sends the raw file body with its mime type and we persist it to
 * disk under /uploads so it can be served statically.
 */
router.post(
  '/image',
  requireAuth,
  asyncHandler(async (req, res) => {
    const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const ext = ALLOWED[mime];
    if (!ext) {
      throw badRequest('Only PNG, JPG, WEBP or GIF images are supported');
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BYTES) throw badRequest('Image must be 5 MB or smaller');
      chunks.push(chunk);
    }
    if (!size) throw badRequest('Empty image body');

    const buffer = Buffer.concat(chunks);
    const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const { writeFile } = await import('node:fs/promises');
    const path = await import('node:path');
    await writeFile(path.join(UPLOAD_DIR, name), buffer);

    res.status(201).json({ url: `/uploads/${name}`, size, mime });
  }),
);

export default router;

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { get } from '../db.js';
import { jwtSecret, cookieName, cookieOptions, cookiePath } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { asyncHandler } from '../utils.js';

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

// Hash dummy agar waktu respons untuk email tidak terdaftar setara dengan email terdaftar
// (mencegah user enumeration lewat timing).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ message: 'Email dan password wajib diisi' });
  }
  const emailClean = email.trim().toLowerCase().slice(0, 254);
  const passwordClean = password.slice(0, 200);
  const admin = await get('SELECT * FROM admins WHERE LOWER(email) = ?', emailClean);
  const ok = bcrypt.compareSync(passwordClean, admin?.passwordHash || DUMMY_HASH);
  if (!admin || !ok) {
    return res.status(401).json({ message: 'Email atau password salah' });
  }
  const token = jwt.sign({ id: admin.id, email: admin.email, name: admin.name }, jwtSecret, { expiresIn: '1d' });
  res.cookie(cookieName, token, cookieOptions);
  res.json({ token, admin: { id: admin.id, email: admin.email, name: admin.name } });
}));

// Hapus cookie sesi. Aman dipanggil walau sesi sudah kedaluwarsa.
router.post('/logout', (_req, res) => {
  res.clearCookie(cookieName, { ...cookieOptions, maxAge: undefined, path: cookiePath });
  res.json({ ok: true });
});

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const admin = await get('SELECT id, email, name FROM admins WHERE id = ?', req.admin.id);
  if (!admin) return res.status(401).json({ message: 'Unauthorized' });
  res.json({ admin });
}));

export default router;

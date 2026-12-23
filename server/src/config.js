import './env.js';
import crypto from 'crypto';

const raw = process.env.JWT_SECRET || '';
const unsafe = raw.length < 32 || /^(secret|ganti|changeme|password)/i.test(raw);

if (unsafe) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET wajib di-set dengan nilai acak minimal 32 karakter di production');
  }
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('[config] JWT_SECRET tidak aman. Memakai secret acak sementara (token reset saat restart).');
}

export const jwtSecret = process.env.JWT_SECRET;

// Sesi admin disimpan di cookie HttpOnly (tidak bisa dibaca JavaScript / dicuri XSS).
export const cookieName = 'admin_session';
export const cookiePath = '/api';
const rawSameSite = String(process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
const sameSite = ['lax', 'strict', 'none'].includes(rawSameSite) ? rawSameSite : 'lax';
const secure = process.env.COOKIE_SECURE === 'true' || (process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false');

export const cookieOptions = {
  httpOnly: true,
  sameSite,
  secure,
  path: cookiePath,
  maxAge: 24 * 60 * 60 * 1000,
};

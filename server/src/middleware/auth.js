import jwt from 'jsonwebtoken';
import { jwtSecret, cookieName } from '../config.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Menerima Bearer token (API/CLI) atau cookie HttpOnly (browser admin).
// Untuk autentikasi cookie pada request yang mengubah data, wajib header
// X-Requested-With: florist-admin. Header non-sederhana ini memicu preflight CORS
// sehingga situs lain tidak bisa melakukan CSRF walau cookie SameSite=None.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookieToken = req.cookies?.[cookieName] || '';
  const token = bearer || cookieToken;
  if (!token) return res.status(401).json({ message: 'Unauthorized' });

  try {
    req.admin = jwt.verify(token, jwtSecret);
  } catch {
    return res.status(401).json({ message: 'Token tidak valid' });
  }

  req.authMethod = bearer ? 'bearer' : 'cookie';
  if (req.authMethod === 'cookie' && !SAFE_METHODS.has(req.method.toUpperCase())) {
    if (req.get('X-Requested-With') !== 'florist-admin') {
      return res.status(403).json({ message: 'Permintaan ditolak: header CSRF tidak valid' });
    }
  }

  next();
}

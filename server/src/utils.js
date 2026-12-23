export function slugify(text = '', fallback = 'item') {
  const base = String(text)
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140)
    .replace(/-+$/g, '');
  return base || `${fallback}-${Date.now().toString(36)}`;
}

export function parseJSON(value, fallback) {
  if (!value) return fallback;
  try { return JSON.parse(value); } catch { return fallback; }
}

// Escape wildcard LIKE agar input pengguna tidak bisa memakai % dan _ sebagai pola.
// Dipakai bersama: LIKE ? ESCAPE '!'
export function escapeLike(value) {
  return String(value).replace(/[!%_]/g, '!$&');
}

// Bungkus handler async agar error/rejection diteruskan ke error middleware (Express 4).
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function isUniqueError(err) {
  const code = err?.code || '';
  return code === 'ER_DUP_ENTRY' || err?.errno === 1062 || /UNIQUE|duplicate/i.test(String(err?.message || ''));
}

// Hanya izinkan http(s) dan tautan internal. Menolak javascript:, data:, vbscript:, dll.
export function safeLink(value) {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (/^\/(?!\/)/.test(v)) return v;
  return '';
}

export function safeExternalUrl(value) {
  const v = String(value ?? '').trim();
  return /^https?:\/\//i.test(v) ? v : '';
}

export function safeImageUrl(value) {
  const v = String(value ?? '').trim();
  if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(v)) return v;
  return /^https?:\/\//i.test(v) ? v : '';
}

export function safeEmail(value) {
  const v = String(value ?? '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : '';
}

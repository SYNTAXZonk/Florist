import { safeImageUrl } from './utils.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const notFound = (message) => new HttpError(404, message);

export function asString(value, { name = 'Nilai', required = false, max = 255 } = {}) {
  if (value === undefined || value === null) {
    if (required) throw badRequest(`${name} wajib diisi`);
    return undefined;
  }
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const text = value.trim();
  if (!text && required) throw badRequest(`${name} wajib diisi`);
  if (text.length > max) throw badRequest(`${name} maksimal ${max} karakter`);
  return text;
}

export function asInt(value, { name = 'Nilai', required = false, min = -2147483648, max = 2147483647, defaultValue } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw badRequest(`${name} wajib diisi`);
    return defaultValue;
  }
  if (typeof value === 'boolean' || typeof value === 'object') throw badRequest(`${name} harus berupa angka`);
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw badRequest(`${name} harus berupa angka bulat`);
  if (n < min || n > max) throw badRequest(`${name} harus di antara ${min} dan ${max}`);
  return n;
}

export function asId(value, name = 'ID') {
  return asInt(value, { name, required: true, min: 1, max: 2147483647 });
}

export function asBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (value === true || value === 1 || value === '1' || value === 'true') return true;
  if (value === false || value === 0 || value === '0' || value === 'false') return false;
  throw badRequest('Nilai status tidak valid');
}

export function asUrl(value, name, validator) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const raw = value.trim();
  if (raw.length > 2000) throw badRequest(`${name} terlalu panjang`);
  const clean = validator(raw);
  if (clean !== raw) throw badRequest(`${name} tidak valid (gunakan http/https, tautan internal, atau /uploads/...)`);
  return clean;
}

export function asImageUrl(value, name = 'Gambar') {
  return asUrl(value, name, safeImageUrl);
}

// Warna hex 6 digit (#RRGGBB). Dinormalisasi ke huruf besar.
export function asColor(value, name = 'Warna') {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa kode warna hex`);
  const v = value.trim();
  if (!v) return '';
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw badRequest(`${name} harus berformat hex 6 digit, contoh #2F5D4E`);
  return v.toUpperCase();
}

// URL dasar situs (origin, boleh dengan subpath). Tanpa query/hash, tanpa slash akhir.
export function asBaseUrl(value, name = 'URL situs') {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const raw = value.trim();
  if (!raw) return '';
  if (raw.length > 300) throw badRequest(`${name} terlalu panjang`);
  let u;
  try { u = new URL(raw); } catch { throw badRequest(`${name} tidak valid (contoh: https://tokobunga.id)`); }
  if (!/^https?:$/.test(u.protocol)) throw badRequest(`${name} harus diawali http:// atau https://`);
  if (u.username || u.password || u.search || u.hash) throw badRequest(`${name} tidak boleh berisi kredensial, query, atau #`);
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
}

export function asTwitterHandle(value, name = 'Akun Twitter/X') {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const raw = value.trim();
  if (!raw) return '';
  const handle = raw.startsWith('@') ? raw.slice(1) : raw;
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) throw badRequest(`${name} hanya boleh huruf, angka, underscore, maksimal 15 karakter`);
  return `@${handle}`;
}

export function asVerification(value, name = 'Kode verifikasi') {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const v = value.trim();
  if (!v) return '';
  if (!/^[A-Za-z0-9_\-]{8,200}$/.test(v)) throw badRequest(`${name} tidak valid`);
  return v;
}

export function asEmail(value, name = 'Email') {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw badRequest(`${name} harus berupa teks`);
  const v = value.trim();
  if (v.length > 254) throw badRequest(`${name} terlalu panjang`);
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw badRequest(`${name} tidak valid`);
  return v;
}

export function asPhone(value, name = 'Nomor WhatsApp') {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' && typeof value !== 'number') throw badRequest(`${name} harus berupa teks`);
  const v = String(value).trim();
  if (v.length > 30) throw badRequest(`${name} maksimal 30 karakter`);
  if (v && !/^[0-9+\-\s()]{5,30}$/.test(v)) throw badRequest(`${name} hanya boleh angka, spasi, +, -, dan tanda kurung`);
  return v;
}

export function asIdList(value, { name = 'Daftar', max = 50 } = {}) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw badRequest(`${name} harus berupa daftar`);
  if (value.length > max) throw badRequest(`${name} maksimal ${max} item`);
  const ids = [];
  for (const v of value) {
    const n = asInt(v, { name, min: 1, max: 2147483647 });
    if (!ids.includes(n)) ids.push(n);
  }
  return ids;
}

export function asImageList(value, { name = 'Gambar', max = 12 } = {}) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw badRequest(`${name} harus berupa daftar`);
  if (value.length > max) throw badRequest(`${name} maksimal ${max} file`);
  const out = [];
  for (const v of value) {
    if (v === undefined || v === null || v === '') continue;
    if (typeof v !== 'string') throw badRequest(`${name} tidak valid`);
    const raw = v.trim();
    if (raw.length > 2000) throw badRequest(`${name} terlalu panjang`);
    const clean = safeImageUrl(raw);
    if (clean !== raw) throw badRequest(`${name} tidak valid`);
    if (clean) out.push(clean);
  }
  return out;
}

// Spesifikasi produk: objek bebas (maks 30 baris, nilai teks/angka <= 500 karakter).
export function parseSpecs(value, name = 'Spesifikasi') {
  if (value === undefined) return undefined;
  if (value === null) return '{}';
  let obj = value;
  if (typeof value === 'string') {
    if (value.length > 8000) throw badRequest(`${name} terlalu panjang`);
    try {
      obj = JSON.parse(value);
    } catch {
      throw badRequest(`${name} harus berupa objek JSON yang valid`);
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw badRequest(`${name} harus berupa objek`);
  const entries = Object.entries(obj);
  if (entries.length > 30) throw badRequest(`${name} maksimal 30 baris`);
  const clean = {};
  for (const [rawKey, rawVal] of entries) {
    const key = String(rawKey).trim();
    if (!key || key.length > 60) throw badRequest(`Nama baris ${name.toLowerCase()} tidak valid`);
    if (rawVal === undefined || rawVal === null) continue;
    if (typeof rawVal === 'object') throw badRequest(`Nilai ${name.toLowerCase()} "${key}" harus teks atau angka`);
    const val = String(rawVal).trim();
    if (val.length > 500) throw badRequest(`Nilai ${name.toLowerCase()} "${key}" maksimal 500 karakter`);
    if (val) clean[key] = val;
  }
  return JSON.stringify(clean);
}

export function questions(count) {
  return Array.from({ length: count }, () => '?').join(',');
}

import './env.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb } from './db.js';
import { asyncHandler } from './utils.js';
import { resolvePageSeo, injectHtml, buildSitemap, buildRobots, buildManifest } from './seo.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import uploadRoutes from './routes/upload.js';
import mediaRoutes from './routes/media.js';

await initDb();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

const app = express();
const PORT = process.env.PORT || 4000;
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
if (process.env.TRUST_PROXY) {
  const v = process.env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(v) ? Number(v) : v);
}

// Origin frontend yang diizinkan (bisa lebih dari satu, pisahkan dengan koma).
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));

// Security headers dasar
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline'; font-src 'self' data:; " +
    "connect-src 'self' ws: http://localhost:4000 https:; frame-ancestors 'none'; " +
    "base-uri 'self'; form-action 'self'"
  );
  next();
});

app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

// File upload hanya boleh dibaca sebagai gambar, tidak pernah dieksekusi sebagai HTML/JS.
const IMAGE_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif' };
app.use('/uploads', express.static(path.resolve('uploads'), {
  dotfiles: 'deny',
  setHeaders(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', IMAGE_MIME[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  },
}));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/admin/media', mediaRoutes);
app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint API tidak ditemukan' }));

// ===== SEO teknis: sitemap, robots, manifest (dinamis dari pengaturan admin) =====
app.get('/sitemap.xml', asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.type('application/xml').send(await buildSitemap(req));
}));
app.get('/robots.txt', asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.type('text/plain').send(await buildRobots(req));
}));
app.get('/site.webmanifest', asyncHandler(async (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.type('application/manifest+json').send(JSON.stringify(await buildManifest()));
}));

// ===== Sajikan frontend hasil build + injeksi meta per halaman (HTML source siap crawler) =====
app.use(express.static(CLIENT_DIST, {
  index: false,
  setHeaders(res, filePath) {
    if (filePath.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    else res.setHeader('Cache-Control', 'public, max-age=3600');
  },
}));

app.get('*', asyncHandler(async (req, res, next) => {
  // File aset yang tidak ditemukan jangan dikembalikan sebagai HTML.
  if (path.extname(req.path)) return next();
  let template;
  try {
    template = await fs.readFile(path.join(CLIENT_DIST, 'index.html'), 'utf8');
  } catch {
    return res.status(503).type('text/plain').send('Frontend belum di-build. Jalankan: cd client && npm run build');
  }
  const seo = await resolvePageSeo(req);
  res.status(seo.status);
  res.setHeader('Cache-Control', 'no-cache');
  if (seo.status === 404 || req.path === '/admin' || req.path.startsWith('/admin/')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  res.type('html').send(injectHtml(template, seo.head, seo.noscript));
}));

app.use((err, _req, res, _next) => {
  let status = Number(err.status) || (err.name === 'MulterError' ? (err.code === 'LIMIT_FILE_SIZE' ? 413 : 400) : 500);
  let message = err.message || 'Terjadi kesalahan pada server';

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Format JSON tidak valid';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Ukuran permintaan terlalu besar';
  } else if (status >= 500 && /FOREIGN KEY|ER_NO_REFERENCED_ROW|ER_ROW_IS_REFERENCED/i.test(message)) {
    status = 400;
    message = 'Data terkait tidak ditemukan atau masih dipakai';
  }

  if (status >= 500) {
    console.error(err);
    if (isProd) message = 'Terjadi kesalahan pada server';
  }
  res.status(status).json({ message });
});

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});

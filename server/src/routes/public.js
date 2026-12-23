import { Router } from 'express';
import crypto from 'crypto';
import { all, get, run } from '../db.js';
import { escapeLike, asyncHandler } from '../utils.js';
import { attachProductRelations } from '../productRelations.js';

const router = Router();

// whereSql hanya berasal dari konstanta internal di file ini, nilai selalu parameter terikat.
async function getProductBy(whereSql, params) {
  const rows = await all(`SELECT * FROM products WHERE ${whereSql} LIMIT 1`, ...params);
  return (await attachProductRelations(rows))[0] || null;
}

const cleanText = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const cleanNumber = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const activeProductCategories = async () => all('SELECT * FROM categories WHERE active = 1 ORDER BY `order` ASC, name ASC');

router.get('/settings', asyncHandler(async (_req, res) => {
  res.json(await get('SELECT * FROM site_settings WHERE id = 1'));
}));

// ===== Statistik pengunjung (footer) =====
// Pengunjung diidentifikasi cookie acak 'visitor_id' (HttpOnly, 30 hari) — tanpa IP/UA yang disimpan.
const VISITOR_COOKIE = 'visitor_id';
const VISITOR_ID_RE = /^[A-Za-z0-9-]{16,64}$/;
const ACTIVE_WINDOW_MS = 5 * 60 * 1000;
const sqlNow = (d = new Date()) => d.toISOString().slice(0, 19).replace('T', ' ');

async function touchVisitor(req, res, countVisit) {
  const now = sqlNow();
  let vid = typeof req.cookies?.[VISITOR_COOKIE] === 'string' ? req.cookies[VISITOR_COOKIE] : '';
  if (!VISITOR_ID_RE.test(vid)) {
    vid = crypto.randomUUID();
    await run('INSERT INTO visitors (visitorId, visits, firstSeen, lastSeen) VALUES (?, 1, ?, ?)', vid, now, now);
    const secure = process.env.COOKIE_SECURE === 'true'
      || (process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false');
    res.cookie(VISITOR_COOKIE, vid, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 30 * 24 * 60 * 60 * 1000, secure });
    return;
  }
  const existing = await get('SELECT id FROM visitors WHERE visitorId = ?', vid);
  if (existing) {
    if (countVisit) await run('UPDATE visitors SET visits = visits + 1, lastSeen = ? WHERE visitorId = ?', now, vid);
    else await run('UPDATE visitors SET lastSeen = ? WHERE visitorId = ?', now, vid);
  } else {
    await run('INSERT INTO visitors (visitorId, visits, firstSeen, lastSeen) VALUES (?, 1, ?, ?)', vid, now, now);
  }
}

// Kunjungan halaman (frontend memanggil saat halaman/route dimuat).
router.post('/visits/track', asyncHandler(async (req, res) => {
  await touchVisitor(req, res, true);
  res.json({ ok: true });
}));

// Heartbeat saat halaman terbuka: hanya memperbarui lastSeen agar status "online" akurat.
router.post('/visits/ping', asyncHandler(async (req, res) => {
  await touchVisitor(req, res, false);
  res.json({ ok: true });
}));

router.get('/visits/stats', asyncHandler(async (_req, res) => {
  const cutoff = sqlNow(new Date(Date.now() - ACTIVE_WINDOW_MS));
  const [total, visits, active] = await Promise.all([
    get('SELECT COUNT(*) AS c FROM visitors'),
    get('SELECT COALESCE(SUM(visits), 0) AS c FROM visitors'),
    get('SELECT COUNT(*) AS c FROM visitors WHERE lastSeen >= ?', cutoff),
  ]);
  res.set('Cache-Control', 'no-store');
  res.json({
    totalVisitors: Number(total?.c || 0),
    totalVisits: Number(visits?.c || 0),
    activeVisitors: Number(active?.c || 0),
  });
}));

router.get('/categories', asyncHandler(async (_req, res) => {
  res.json(await activeProductCategories());
}));

router.get('/themes', asyncHandler(async (_req, res) => {
  res.json(await all('SELECT * FROM themes ORDER BY name ASC'));
}));

router.get('/cities', asyncHandler(async (_req, res) => {
  res.json(await all('SELECT * FROM cities ORDER BY name ASC'));
}));

router.get('/benefits', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM benefits WHERE active = 1 ORDER BY `order` ASC, id ASC');
  res.json(rows.map((b) => ({ ...b, active: !!b.active })));
}));

router.get('/reviews', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM reviews WHERE active = 1 ORDER BY createdAt DESC');
  res.json(rows.map((r) => ({ ...r, active: !!r.active })));
}));

router.get('/products', asyncHandler(async (req, res) => {
  const conditions = ['p.active = 1'];
  const params = [];

  const category = cleanText(req.query.category, 140);
  const theme = cleanText(req.query.theme, 140);
  const city = cleanText(req.query.city, 140);
  const term = cleanText(req.query.q, 100).toLowerCase();
  const featured = req.query.featured;

  if (category) { conditions.push('c.slug = ?'); params.push(category); }
  if (theme) {
    conditions.push('EXISTS (SELECT 1 FROM product_themes pt JOIN themes t ON t.id=pt.themeId WHERE pt.productId=p.id AND t.slug = ?)');
    params.push(theme);
  }
  if (city) {
    conditions.push('EXISTS (SELECT 1 FROM product_cities pc JOIN cities ci ON ci.id=pc.cityId WHERE pc.productId=p.id AND ci.slug = ?)');
    params.push(city);
  }
  if (featured === 'true' || featured === '1') { conditions.push('p.featured = 1'); }
  if (term) {
    // ESCAPE '!' membuat %, _, dan ! dari pengguna diperlakukan sebagai huruf biasa.
    conditions.push("LOWER(p.name) LIKE ? ESCAPE '!'");
    params.push(`%${escapeLike(term)}%`);
  }

  const sql = `SELECT p.* FROM products p JOIN categories c ON c.id = p.categoryId WHERE ${conditions.join(' AND ')} ORDER BY p.createdAt DESC`;
  let products = await attachProductRelations(await all(sql, ...params));

  const minN = cleanNumber(req.query.min);
  const maxN = cleanNumber(req.query.max);
  if (minN !== null || maxN !== null) {
    products = products.filter((p) => {
      const eff = p.discountPrice || p.price;
      if (minN !== null && eff < minN) return false;
      if (maxN !== null && eff > maxN) return false;
      return true;
    });
  }

  const sort = cleanText(req.query.sort, 20);
  if (sort === 'price_asc') products.sort((a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price));
  if (sort === 'price_desc') products.sort((a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price));
  if (sort === 'name_asc') products.sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const limit = Number.parseInt(cleanText(req.query.limit, 5), 10);
  if (Number.isInteger(limit) && limit > 0) products = products.slice(0, Math.min(limit, 100));
  res.json(products);
}));

router.get('/products/:slug', asyncHandler(async (req, res) => {
  const slug = cleanText(req.params.slug, 200);
  const product = slug ? await getProductBy('slug = ? AND active = 1', [slug]) : null;
  if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan' });
  res.json(product);
}));

router.get('/home', asyncHandler(async (_req, res) => {
  const [settings, categories, benefits, featured] = await Promise.all([
    get('SELECT * FROM site_settings WHERE id = 1'),
    activeProductCategories(),
    all('SELECT * FROM benefits WHERE active = 1 ORDER BY `order` ASC, id ASC'),
    all('SELECT * FROM products WHERE active = 1 AND featured = 1 ORDER BY createdAt DESC LIMIT 8'),
  ]);
  const categoriesWithProducts = [];
  for (const cat of categories) {
    const rows = await all('SELECT * FROM products WHERE active = 1 AND categoryId = ? ORDER BY createdAt DESC LIMIT 4', cat.id);
    categoriesWithProducts.push({ ...cat, active: !!cat.active, products: await attachProductRelations(rows) });
  }
  res.json({
    settings,
    categories: categoriesWithProducts,
    benefits: benefits.map((b) => ({ ...b, active: !!b.active })),
    featured: await attachProductRelations(featured),
  });
}));

export default router;

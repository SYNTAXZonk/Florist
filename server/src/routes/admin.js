import { Router } from 'express';
import { all, get, run, tx } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { slugify, safeLink, safeExternalUrl, asyncHandler, isUniqueError } from '../utils.js';
import {
  asString, asInt, asId, asBool, asUrl, asImageUrl, asEmail, asPhone,
  asIdList, asImageList, parseSpecs, questions, badRequest, notFound,
  asColor, asBaseUrl, asTwitterHandle, asVerification,
} from '../validate.js';
import { attachProductRelations, oneProduct } from '../productRelations.js';

const router = Router();
router.use(requireAuth);

function asObject(value) {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) throw badRequest('Body harus berupa objek JSON');
  return value;
}

const parseId = (req, name = 'ID') => asId(req.params.id, name);

// Dashboard
router.get('/stats', asyncHandler(async (_req, res) => {
  const [products, categories, reviews, themes, cities] = await Promise.all([
    get('SELECT COUNT(*) AS c FROM products'),
    get('SELECT COUNT(*) AS c FROM categories'),
    get('SELECT COUNT(*) AS c FROM reviews'),
    get('SELECT COUNT(*) AS c FROM themes'),
    get('SELECT COUNT(*) AS c FROM cities'),
  ]);
  res.json({
    products: products.c,
    categories: categories.c,
    reviews: reviews.c,
    themes: themes.c,
    cities: cities.c,
  });
}));

// Settings — daftar field, panjang, dan validator adalah konstanta (bukan dari input).
const SETTINGS_TEXT = {
  brandName: ['Nama brand', 120],
  tagline: ['Tagline', 300],
  heroTitle: ['Judul hero', 300],
  heroSubtitle: ['Subjudul hero', 1200],
  heroCtaText: ['Teks tombol hero', 120],
  promoText: ['Teks promo', 500],
  aboutTitle: ['Judul tentang', 200],
  aboutContent: ['Isi tentang', 10000],
  footerNote: ['Catatan footer', 500],
  seoTitle: ['Judul SEO', 160],
  seoDescription: ['Deskripsi SEO', 320],
  seoKeywords: ['Kata kunci SEO', 500],
  waOrderTemplate: ['Template pesan pesanan WhatsApp', 2000],
  waInquiryTemplate: ['Template tanya stok WhatsApp', 1000],
};
const SETTINGS_OTHER = {
  logoUrl: ['Logo', asImageUrl],
  faviconUrl: ['Favicon', asImageUrl],
  heroImageUrl: ['Gambar hero', asImageUrl],
  aboutImageUrl: ['Gambar tentang', asImageUrl],
  heroCtaLink: ['Tautan tombol hero', (v) => asUrl(v, 'Tautan tombol hero', safeLink)],
  instagram: ['Link Instagram', (v) => asUrl(v, 'Link Instagram', safeExternalUrl)],
  facebook: ['Link Facebook', (v) => asUrl(v, 'Link Facebook', safeExternalUrl)],
  whatsapp: ['Nomor WhatsApp', (v) => asPhone(v, 'Nomor WhatsApp')],
  whatsappDisplay: ['Nomor WhatsApp tampil', (v) => asString(v, { name: 'Nomor WhatsApp tampil', max: 60 })],
  email: ['Email', (v) => asEmail(v, 'Email')],
  address: ['Alamat', (v) => asString(v, { name: 'Alamat', max: 500 })],
  openingHours: ['Jam buka', (v) => asString(v, { name: 'Jam buka', max: 200 })],
  siteUrl: ['URL situs', (v) => asBaseUrl(v, 'URL situs')],
  seoOgImageUrl: ['Gambar berbagi SEO', asImageUrl],
  seoTwitterHandle: ['Akun Twitter/X', (v) => asTwitterHandle(v, 'Akun Twitter/X')],
  seoGoogleVerification: ['Kode verifikasi Google', (v) => asVerification(v, 'Kode verifikasi Google')],
  seoBingVerification: ['Kode verifikasi Bing', (v) => asVerification(v, 'Kode verifikasi Bing')],
};
// Palet warna tema (divalidasi sebagai hex 6 digit, dipakai sebagai CSS variable di frontend).
const SETTINGS_COLORS = {
  themePrimary: ['Warna utama', '#2F5D4E'],
  themePrimaryDark: ['Warna utama gelap', '#244A3E'],
  themeAccent: ['Warna aksen', '#C86B52'],
  themeBackground: ['Latar halaman', '#FAF8F4'],
  themeSurface: ['Permukaan/kartu', '#FFFFFF'],
  themeInk: ['Teks utama', '#2C2C2A'],
  themeMuted: ['Teks sekunder', '#6A6A64'],
  themeWhatsApp: ['Tombol WhatsApp', '#3D7A5A'],
};

router.get('/settings', asyncHandler(async (_req, res) => {
  res.json(await get('SELECT * FROM site_settings WHERE id = 1'));
}));

router.put('/settings', asyncHandler(async (req, res) => {
  const data = asObject(req.body);
  const sets = [];
  const values = [];

  for (const [key, [label, max]] of Object.entries(SETTINGS_TEXT)) {
    if (data[key] === undefined) continue;
    const value = asString(data[key], { name: label, max });
    sets.push(`${key} = ?`);
    values.push(value ?? '');
  }
  for (const [key, [label]] of Object.entries(SETTINGS_COLORS)) {
    if (data[key] === undefined) continue;
    const value = asColor(data[key], label);
    if (!value) throw badRequest(`${label} wajib diisi`);
    sets.push(`${key} = ?`);
    values.push(value);
  }
  for (const [key, [label, validate]] of Object.entries(SETTINGS_OTHER)) {
    if (data[key] === undefined) continue;
    let raw = data[key];
    if (key === 'whatsapp' && typeof raw === 'number') raw = String(raw);
    if (typeof raw !== 'string') throw badRequest(`${label} harus berupa teks`);
    const value = validate(raw);
    sets.push(`${key} = ?`);
    values.push(value ?? '');
  }
  if (data.seoIndex !== undefined) {
    sets.push('seoIndex = ?');
    values.push(asBool(data.seoIndex, true) ? 1 : 0);
  }

  if (sets.length) await run(`UPDATE site_settings SET ${sets.join(', ')} WHERE id = 1`, ...values);
  res.json(await get('SELECT * FROM site_settings WHERE id = 1'));
}));

// Categories
const categoryView = (row) => (row ? { ...row, active: !!row.active } : row);
router.get('/categories', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.categoryId = c.id) AS productCount FROM categories c ORDER BY c.`order` ASC, c.name ASC');
  res.json(rows.map(categoryView));
}));

router.post('/categories', asyncHandler(async (req, res) => {
  const body = asObject(req.body);
  const name = asString(body.name, { name: 'Nama kategori', required: true, max: 120 });
  const slugRaw = asString(body.slug, { name: 'Slug', max: 140 });
  const slug = slugify(slugRaw || name, 'kategori');
  const imageUrl = asImageUrl(body.imageUrl, 'Gambar kategori') ?? '';
  const description = asString(body.description, { name: 'Deskripsi kategori', max: 2000 }) ?? '';
  const metaTitle = asString(body.metaTitle, { name: 'Judul SEO kategori', max: 160 }) ?? '';
  const metaDescription = asString(body.metaDescription, { name: 'Deskripsi SEO kategori', max: 320 }) ?? '';
  const order = asInt(body.order, { name: 'Urutan', min: -1000000, max: 1000000, defaultValue: 0 });
  const active = asBool(body.active, true) ? 1 : 0;
  let id;
  try {
    const info = await run(
      'INSERT INTO categories (name, slug, imageUrl, description, metaTitle, metaDescription, `order`, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      name, slug, imageUrl, description, metaTitle, metaDescription, order, active
    );
    id = Number(info.lastInsertRowid);
  } catch (e) {
    if (isUniqueError(e)) throw badRequest('Slug kategori sudah dipakai');
    throw e;
  }
  res.json(categoryView(await get('SELECT * FROM categories WHERE id = ?', id)));
}));

router.put('/categories/:id', asyncHandler(async (req, res) => {
  const id = parseId(req);
  const existing = await get('SELECT * FROM categories WHERE id = ?', id);
  if (!existing) throw notFound('Kategori tidak ditemukan');
  const body = asObject(req.body);

  const name = body.name !== undefined
    ? asString(body.name, { name: 'Nama kategori', required: true, max: 120 })
    : existing.name;
  let slug = existing.slug;
  if (body.slug !== undefined) {
    const slugRaw = asString(body.slug, { name: 'Slug', max: 140 });
    if (slugRaw) slug = slugify(slugRaw, 'kategori');
    else if (body.name !== undefined) slug = slugify(name, 'kategori');
  } else if (body.name !== undefined) {
    slug = slugify(name, 'kategori');
  }
  const imageUrl = body.imageUrl !== undefined
    ? (asImageUrl(body.imageUrl, 'Gambar kategori') ?? '')
    : existing.imageUrl;
  const description = body.description !== undefined
    ? (asString(body.description, { name: 'Deskripsi kategori', max: 2000 }) ?? '')
    : (existing.description ?? '');
  const metaTitle = body.metaTitle !== undefined
    ? (asString(body.metaTitle, { name: 'Judul SEO kategori', max: 160 }) ?? '')
    : (existing.metaTitle ?? '');
  const metaDescription = body.metaDescription !== undefined
    ? (asString(body.metaDescription, { name: 'Deskripsi SEO kategori', max: 320 }) ?? '')
    : (existing.metaDescription ?? '');
  const order = body.order !== undefined
    ? asInt(body.order, { name: 'Urutan', min: -1000000, max: 1000000, defaultValue: existing.order })
    : existing.order;
  const active = body.active !== undefined ? (asBool(body.active, !!existing.active) ? 1 : 0) : existing.active;

  try {
    await run(
      'UPDATE categories SET name = ?, slug = ?, imageUrl = ?, description = ?, metaTitle = ?, metaDescription = ?, `order` = ?, active = ? WHERE id = ?',
      name, slug, imageUrl, description, metaTitle, metaDescription, order, active, id
    );
  } catch (e) {
    if (isUniqueError(e)) throw badRequest('Slug kategori sudah dipakai');
    throw e;
  }
  res.json(categoryView(await get('SELECT * FROM categories WHERE id = ?', id)));
}));

router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const id = parseId(req);
  const existing = await get('SELECT id FROM categories WHERE id = ?', id);
  if (!existing) throw notFound('Kategori tidak ditemukan');
  const count = (await get('SELECT COUNT(*) AS c FROM products WHERE categoryId = ?', id)).c;
  if (count > 0) throw badRequest('Kategori masih memiliki produk. Pindahkan/hapus produk dulu.');
  await run('DELETE FROM categories WHERE id = ?', id);
  res.json({ ok: true });
}));

// Themes & Cities — SQL sepenuhnya konstanta per resource (tidak ada interpolasi identifier).
const SIMPLE_RESOURCES = {
  themes: {
    label: 'Tema',
    fallback: 'tema',
    listSql: 'SELECT t.*, (SELECT COUNT(*) FROM product_themes pt WHERE pt.themeId = t.id) AS productCount FROM themes t ORDER BY t.name ASC',
    getSql: 'SELECT * FROM themes WHERE id = ?',
    insertSql: 'INSERT INTO themes (name, slug) VALUES (?, ?)',
    updateSql: 'UPDATE themes SET name = ?, slug = ? WHERE id = ?',
    deleteSql: 'DELETE FROM themes WHERE id = ?',
  },
  cities: {
    label: 'Kota',
    fallback: 'kota',
    listSql: 'SELECT t.*, (SELECT COUNT(*) FROM product_cities pt WHERE pt.cityId = t.id) AS productCount FROM cities t ORDER BY t.name ASC',
    getSql: 'SELECT * FROM cities WHERE id = ?',
    insertSql: 'INSERT INTO cities (name, slug) VALUES (?, ?)',
    updateSql: 'UPDATE cities SET name = ?, slug = ? WHERE id = ?',
    deleteSql: 'DELETE FROM cities WHERE id = ?',
  },
};

function registerSimpleResource(resource) {
  const cfg = SIMPLE_RESOURCES[resource];
  const label = cfg.label;

  router.get(`/${resource}`, asyncHandler(async (_req, res) => {
    res.json(await all(cfg.listSql));
  }));

  router.post(`/${resource}`, asyncHandler(async (req, res) => {
    const body = asObject(req.body);
    const name = asString(body.name, { name: `Nama ${label}`, required: true, max: 120 });
    const slugRaw = asString(body.slug, { name: 'Slug', max: 140 });
    const slug = slugify(slugRaw || name, cfg.fallback);
    let id;
    try {
      const info = await run(cfg.insertSql, name, slug);
      id = Number(info.lastInsertRowid);
    } catch (e) {
      if (isUniqueError(e)) throw badRequest(`Slug ${label.toLowerCase()} sudah dipakai`);
      throw e;
    }
    res.json(await get(cfg.getSql, id));
  }));

  router.put(`/${resource}/:id`, asyncHandler(async (req, res) => {
    const id = parseId(req);
    const existing = await get(cfg.getSql, id);
    if (!existing) throw notFound(`${label} tidak ditemukan`);
    const body = asObject(req.body);
    const name = body.name !== undefined
      ? asString(body.name, { name: `Nama ${label}`, required: true, max: 120 })
      : existing.name;
    let slug = existing.slug;
    if (body.slug !== undefined) {
      const slugRaw = asString(body.slug, { name: 'Slug', max: 140 });
      if (slugRaw) slug = slugify(slugRaw, cfg.fallback);
      else if (body.name !== undefined) slug = slugify(name, cfg.fallback);
    } else if (body.name !== undefined) {
      slug = slugify(name, cfg.fallback);
    }
    try {
      await run(cfg.updateSql, name, slug, id);
    } catch (e) {
      if (isUniqueError(e)) throw badRequest(`Slug ${label.toLowerCase()} sudah dipakai`);
      throw e;
    }
    res.json(await get(cfg.getSql, id));
  }));

  router.delete(`/${resource}/:id`, asyncHandler(async (req, res) => {
    const id = parseId(req);
    await run(cfg.deleteSql, id);
    res.json({ ok: true });
  }));
}

registerSimpleResource('themes');
registerSimpleResource('cities');

// Products
const REL_TABLES = {
  themes: 'themes',
  cities: 'cities',
};

async function filterExistingIds(resource, ids) {
  if (!Object.hasOwn(REL_TABLES, resource)) throw new Error('Relasi tidak dikenal');
  if (!ids || !ids.length) return [];
  const table = REL_TABLES[resource];
  const rows = await all(`SELECT id FROM ${table} WHERE id IN (${questions(ids.length)})`, ...ids);
  const found = new Set(rows.map((r) => Number(r.id)));
  return ids.filter((id) => found.has(id));
}

async function upsertProductRelations(productId, images, themeIds, cityIds) {
  if (Array.isArray(images)) {
    await run('DELETE FROM product_images WHERE productId = ?', productId);
    for (let i = 0; i < images.length; i += 1) {
      await run('INSERT INTO product_images (productId, url, `order`) VALUES (?, ?, ?)', productId, images[i], i);
    }
  }
  if (Array.isArray(themeIds)) {
    await run('DELETE FROM product_themes WHERE productId = ?', productId);
    for (const themeId of themeIds) {
      await run('INSERT INTO product_themes (productId, themeId) VALUES (?, ?)', productId, themeId);
    }
  }
  if (Array.isArray(cityIds)) {
    await run('DELETE FROM product_cities WHERE productId = ?', productId);
    for (const cityId of cityIds) {
      await run('INSERT INTO product_cities (productId, cityId) VALUES (?, ?)', productId, cityId);
    }
  }
}

// Validasi & normalisasi field produk. `existing` null = create.
function parseProductCore(body, existing) {
  const isUpdate = !!existing;
  const out = {};

  if (!isUpdate || body.name !== undefined) {
    out.name = asString(body.name, { name: 'Nama produk', required: true, max: 200 });
  } else {
    out.name = existing.name;
  }

  const slugRaw = asString(body.slug, { name: 'Slug', max: 140 });
  if (!isUpdate) {
    out.slug = slugify(slugRaw || out.name, 'produk');
  } else if (slugRaw) {
    out.slug = slugify(slugRaw, 'produk');
  } else if (body.name !== undefined) {
    out.slug = slugify(out.name, 'produk');
  } else {
    out.slug = existing.slug;
  }

  if (!isUpdate || body.categoryId !== undefined) {
    out.categoryId = asId(body.categoryId, 'Kategori');
  } else {
    out.categoryId = existing.categoryId;
  }

  if (!isUpdate || body.price !== undefined) {
    out.price = asInt(body.price, { name: 'Harga', required: true, min: 0, max: 1_000_000_000_000 });
  } else {
    out.price = existing.price;
  }

  if (body.discountPrice === undefined && isUpdate) {
    out.discountPrice = existing.discountPrice ?? null;
  } else {
    const d = asInt(body.discountPrice, { name: 'Harga diskon', min: 0, max: 1_000_000_000_000, defaultValue: null });
    out.discountPrice = d === null || d === 0 ? null : d;
  }
  if (out.discountPrice !== null && out.discountPrice >= out.price) {
    throw badRequest('Harga diskon harus lebih kecil dari harga normal');
  }

  if (body.description !== undefined) {
    out.description = asString(body.description, { name: 'Deskripsi', max: 5000 }) ?? '';
  } else {
    out.description = isUpdate ? existing.description : '';
  }

  if (body.metaTitle !== undefined) {
    out.metaTitle = asString(body.metaTitle, { name: 'Judul SEO produk', max: 160 }) ?? '';
  } else {
    out.metaTitle = isUpdate ? (existing.metaTitle ?? '') : '';
  }

  if (body.metaDescription !== undefined) {
    out.metaDescription = asString(body.metaDescription, { name: 'Deskripsi SEO produk', max: 320 }) ?? '';
  } else {
    out.metaDescription = isUpdate ? (existing.metaDescription ?? '') : '';
  }

  if (body.specs !== undefined) {
    out.specs = parseSpecs(body.specs) ?? '{}';
  } else {
    out.specs = isUpdate ? existing.specs : '{}';
  }

  if (body.featured !== undefined) out.featured = asBool(body.featured, isUpdate ? !!existing.featured : false) ? 1 : 0;
  else out.featured = isUpdate ? existing.featured : 0;

  if (body.active !== undefined) out.active = asBool(body.active, isUpdate ? !!existing.active : true) ? 1 : 0;
  else out.active = isUpdate ? existing.active : 1;

  return out;
}

router.get('/products', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM products ORDER BY createdAt DESC');
  res.json(await attachProductRelations(rows));
}));

router.get('/products/:id', asyncHandler(async (req, res) => {
  const p = await oneProduct(parseId(req));
  if (!p) throw notFound('Produk tidak ditemukan');
  res.json(p);
}));

router.post('/products', asyncHandler(async (req, res) => {
  const body = asObject(req.body);
  const core = parseProductCore(body, null);
  if (!(await get('SELECT id FROM categories WHERE id = ?', core.categoryId))) {
    throw badRequest('Kategori tidak ditemukan');
  }
  const images = asImageList(body.images ?? [], { name: 'Gambar produk' }) ?? [];
  const themeIds = await filterExistingIds('themes', asIdList(body.themeIds, { name: 'Tema', max: 50 }) ?? []);
  const cityIds = await filterExistingIds('cities', asIdList(body.cityIds, { name: 'Kota', max: 100 }) ?? []);

  let id;
  try {
    id = await tx(async () => {
      const info = await run(
        `INSERT INTO products (name, slug, categoryId, price, discountPrice, description, metaTitle, metaDescription, specs, featured, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        core.name, core.slug, core.categoryId, core.price, core.discountPrice,
        core.description, core.metaTitle, core.metaDescription, core.specs, core.featured, core.active
      );
      const productId = Number(info.lastInsertRowid);
      await upsertProductRelations(productId, images, themeIds, cityIds);
      return productId;
    });
  } catch (e) {
    if (isUniqueError(e)) throw badRequest('Slug produk sudah dipakai');
    throw e;
  }
  res.json(await oneProduct(id));
}));

router.put('/products/:id', asyncHandler(async (req, res) => {
  const id = parseId(req);
  const existing = await get('SELECT * FROM products WHERE id = ?', id);
  if (!existing) throw notFound('Produk tidak ditemukan');
  const body = asObject(req.body);
  const core = parseProductCore(body, existing);

  if (body.categoryId !== undefined && !(await get('SELECT id FROM categories WHERE id = ?', core.categoryId))) {
    throw badRequest('Kategori tidak ditemukan');
  }

  const images = body.images !== undefined ? asImageList(body.images, { name: 'Gambar produk' }) : undefined;
  const themeIds = body.themeIds !== undefined
    ? await filterExistingIds('themes', asIdList(body.themeIds, { name: 'Tema', max: 50 }) ?? [])
    : undefined;
  const cityIds = body.cityIds !== undefined
    ? await filterExistingIds('cities', asIdList(body.cityIds, { name: 'Kota', max: 100 }) ?? [])
    : undefined;

  try {
    await tx(async () => {
      await run(
        `UPDATE products SET name = ?, slug = ?, categoryId = ?, price = ?, discountPrice = ?, description = ?,
         metaTitle = ?, metaDescription = ?, specs = ?, featured = ?, active = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`,
        core.name, core.slug, core.categoryId, core.price, core.discountPrice,
        core.description, core.metaTitle, core.metaDescription, core.specs, core.featured, core.active, id
      );
      await upsertProductRelations(id, images, themeIds, cityIds);
    });
  } catch (e) {
    if (isUniqueError(e)) throw badRequest('Slug produk sudah dipakai');
    throw e;
  }
  res.json(await oneProduct(id));
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  const id = parseId(req);
  await run('DELETE FROM products WHERE id = ?', id);
  res.json({ ok: true });
}));

// Benefits
router.get('/benefits', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM benefits ORDER BY `order` ASC, id ASC');
  res.json(rows.map((b) => ({ ...b, active: !!b.active })));
}));

router.post('/benefits', asyncHandler(async (req, res) => {
  const body = asObject(req.body);
  const title = asString(body.title, { name: 'Judul', required: true, max: 200 });
  const description = asString(body.description, { name: 'Deskripsi', max: 2000 }) ?? '';
  const iconRaw = asString(body.icon, { name: 'Ikon', max: 50 });
  const icon = iconRaw || 'sparkle';
  const order = asInt(body.order, { name: 'Urutan', min: -1000000, max: 1000000, defaultValue: 0 });
  const active = asBool(body.active, true) ? 1 : 0;
  const info = await run('INSERT INTO benefits (title, description, icon, `order`, active) VALUES (?, ?, ?, ?, ?)', title, description, icon, order, active);
  res.json(await get('SELECT * FROM benefits WHERE id = ?', Number(info.lastInsertRowid)));
}));

router.put('/benefits/:id', asyncHandler(async (req, res) => {
  const id = parseId(req);
  const existing = await get('SELECT * FROM benefits WHERE id = ?', id);
  if (!existing) throw notFound('Keunggulan tidak ditemukan');
  const body = asObject(req.body);
  const title = body.title !== undefined
    ? asString(body.title, { name: 'Judul', required: true, max: 200 })
    : existing.title;
  const description = body.description !== undefined
    ? (asString(body.description, { name: 'Deskripsi', max: 2000 }) ?? '')
    : existing.description;
  const icon = body.icon !== undefined
    ? (asString(body.icon, { name: 'Ikon', max: 50 }) || 'sparkle')
    : existing.icon;
  const order = body.order !== undefined
    ? asInt(body.order, { name: 'Urutan', min: -1000000, max: 1000000, defaultValue: existing.order })
    : existing.order;
  const active = body.active !== undefined ? (asBool(body.active, !!existing.active) ? 1 : 0) : existing.active;
  await run('UPDATE benefits SET title = ?, description = ?, icon = ?, `order` = ?, active = ? WHERE id = ?', title, description, icon, order, active, id);
  res.json(await get('SELECT * FROM benefits WHERE id = ?', id));
}));

router.delete('/benefits/:id', asyncHandler(async (req, res) => {
  await run('DELETE FROM benefits WHERE id = ?', parseId(req));
  res.json({ ok: true });
}));

// Reviews
router.get('/reviews', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM reviews ORDER BY createdAt DESC');
  res.json(rows.map((r) => ({ ...r, active: !!r.active })));
}));

router.post('/reviews', asyncHandler(async (req, res) => {
  const body = asObject(req.body);
  const name = asString(body.name, { name: 'Nama', required: true, max: 120 });
  const content = asString(body.content, { name: 'Isi ulasan', required: true, max: 2000 });
  const rating = asInt(body.rating, { name: 'Rating', min: 1, max: 5, defaultValue: 5 });
  const active = asBool(body.active, true) ? 1 : 0;
  const info = await run('INSERT INTO reviews (name, content, rating, active) VALUES (?, ?, ?, ?)', name, content, rating, active);
  res.json(await get('SELECT * FROM reviews WHERE id = ?', Number(info.lastInsertRowid)));
}));

router.put('/reviews/:id', asyncHandler(async (req, res) => {
  const id = parseId(req);
  const existing = await get('SELECT * FROM reviews WHERE id = ?', id);
  if (!existing) throw notFound('Ulasan tidak ditemukan');
  const body = asObject(req.body);
  const name = body.name !== undefined
    ? asString(body.name, { name: 'Nama', required: true, max: 120 })
    : existing.name;
  const content = body.content !== undefined
    ? asString(body.content, { name: 'Isi ulasan', required: true, max: 2000 })
    : existing.content;
  const rating = body.rating !== undefined
    ? asInt(body.rating, { name: 'Rating', required: true, min: 1, max: 5 })
    : existing.rating;
  const active = body.active !== undefined ? (asBool(body.active, !!existing.active) ? 1 : 0) : existing.active;
  await run('UPDATE reviews SET name = ?, content = ?, rating = ?, active = ? WHERE id = ?', name, content, rating, active, id);
  res.json(await get('SELECT * FROM reviews WHERE id = ?', id));
}));

router.delete('/reviews/:id', asyncHandler(async (req, res) => {
  await run('DELETE FROM reviews WHERE id = ?', parseId(req));
  res.json({ ok: true });
}));

export default router;

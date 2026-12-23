import { Router } from 'express';
import { all, get } from '../db.js';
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

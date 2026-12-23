import { all, get } from './db.js';
import { parseJSON } from './utils.js';
import { questions } from './validate.js';

// Placeholder `?` hanya dibentuk dari jumlah ID numerik hasil query (bukan string pengguna),
// sedangkan seluruh nilai tetap dikirim sebagai parameter terikat.
export async function attachProductRelations(products) {
  if (!products.length) return [];
  const ids = [...new Set(products.map((p) => Number(p.id)).filter((n) => Number.isSafeInteger(n) && n > 0))];
  if (!ids.length) return products;
  const ph = questions(ids.length);
  const catIds = [...new Set(products.map((p) => Number(p.categoryId)).filter((n) => Number.isSafeInteger(n) && n > 0))];
  const [images, themeRows, cityRows, cats] = await Promise.all([
    all(`SELECT * FROM product_images WHERE productId IN (${ph}) ORDER BY \`order\` ASC, id ASC`, ...ids),
    all(`SELECT pt.productId, t.* FROM product_themes pt JOIN themes t ON t.id = pt.themeId WHERE pt.productId IN (${ph}) ORDER BY t.name ASC`, ...ids),
    all(`SELECT pc.productId, c.* FROM product_cities pc JOIN cities c ON c.id = pc.cityId WHERE pc.productId IN (${ph}) ORDER BY c.name ASC`, ...ids),
    catIds.length ? all(`SELECT * FROM categories WHERE id IN (${questions(catIds.length)})`, ...catIds) : [],
  ]);
  const catMap = Object.fromEntries(cats.map((c) => [c.id, c]));
  return products.map((p) => ({
    ...p,
    featured: !!p.featured,
    active: !!p.active,
    specs: parseJSON(p.specs, {}),
    category: catMap[p.categoryId] || null,
    images: images.filter((i) => i.productId === p.id).map(({ productId, ...rest }) => rest),
    themes: themeRows.filter((t) => t.productId === p.id).map(({ productId, ...rest }) => rest),
    cities: cityRows.filter((c) => c.productId === p.id).map(({ productId, ...rest }) => rest),
  }));
}

export async function oneProduct(id) {
  const rows = await all('SELECT * FROM products WHERE id = ?', id);
  return (await attachProductRelations(rows))[0] || null;
}

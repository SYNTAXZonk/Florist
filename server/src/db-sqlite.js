import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'fs';
import path from 'path';

const DB_PATH = process.env.DB_PATH || path.resolve('dev.db');
const dir = path.dirname(DB_PATH);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Semua operasi diserialisasi lewat antrean promise agar transaksi async tetap atomik
// dan tidak bercampur dengan query request lain.
const txContext = new AsyncLocalStorage();
let queue = Promise.resolve();

function exclusive(fn) {
  if (txContext.getStore()) return Promise.resolve().then(fn);
  const run = queue.then(fn, fn);
  queue = run.then(() => {}, () => {});
  return run;
}

export async function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      name TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      brandName TEXT NOT NULL DEFAULT 'Bunga Harum Florist',
      tagline TEXT NOT NULL DEFAULT 'Rangkaian bunga segar untuk setiap momen.',
      logoUrl TEXT NOT NULL DEFAULT '',
      heroTitle TEXT NOT NULL DEFAULT 'Kirim kehangatan lewat rangkaian bunga',
      heroSubtitle TEXT NOT NULL DEFAULT 'Papan bunga, standing flower, buket, dan rangkaian custom untuk ucapan selamat, duka cita, hingga perayaan spesial. Pesan mudah, kirim cepat.',
      heroImageUrl TEXT NOT NULL DEFAULT '',
      heroCtaText TEXT NOT NULL DEFAULT 'Pesan via WhatsApp',
      heroCtaLink TEXT NOT NULL DEFAULT '',
      promoText TEXT NOT NULL DEFAULT 'Diskon spesial minggu ini — rangkaian segar, harga bersahabat.',
      aboutTitle TEXT NOT NULL DEFAULT 'Tentang Kami',
      aboutContent TEXT NOT NULL DEFAULT 'Kami adalah toko bunga yang merangkai setiap pesanan dengan tangan, menggunakan bunga segar pilihan.',
      aboutImageUrl TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '6281234567890',
      whatsappDisplay TEXT NOT NULL DEFAULT '0812-3456-7890',
      email TEXT NOT NULL DEFAULT 'halo@bungaharum.id',
      address TEXT NOT NULL DEFAULT 'Melayani pengiriman ke berbagai kota di Indonesia',
      openingHours TEXT NOT NULL DEFAULT 'Buka setiap hari, 08.00 – 21.00',
      instagram TEXT NOT NULL DEFAULT '',
      facebook TEXT NOT NULL DEFAULT '',
      footerNote TEXT NOT NULL DEFAULT '',
      siteUrl TEXT NOT NULL DEFAULT '',
      seoTitle TEXT NOT NULL DEFAULT '',
      seoDescription TEXT NOT NULL DEFAULT '',
      seoKeywords TEXT NOT NULL DEFAULT '',
      seoOgImageUrl TEXT NOT NULL DEFAULT '',
      faviconUrl TEXT NOT NULL DEFAULT '',
      seoTwitterHandle TEXT NOT NULL DEFAULT '',
      seoGoogleVerification TEXT NOT NULL DEFAULT '',
      seoBingVerification TEXT NOT NULL DEFAULT '',
      seoIndex INTEGER NOT NULL DEFAULT 1,
      themePrimary TEXT NOT NULL DEFAULT '#2F5D4E',
      themePrimaryDark TEXT NOT NULL DEFAULT '#244A3E',
      themeAccent TEXT NOT NULL DEFAULT '#C86B52',
      themeBackground TEXT NOT NULL DEFAULT '#FAF8F4',
      themeSurface TEXT NOT NULL DEFAULT '#FFFFFF',
      themeInk TEXT NOT NULL DEFAULT '#2C2C2A',
      themeMuted TEXT NOT NULL DEFAULT '#6A6A64',
      themeWhatsApp TEXT NOT NULL DEFAULT '#3D7A5A',
      waOrderTemplate TEXT NOT NULL DEFAULT '',
      waInquiryTemplate TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      imageUrl TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      metaTitle TEXT NOT NULL DEFAULT '',
      metaDescription TEXT NOT NULL DEFAULT '',
      "order" INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS themes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS cities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      categoryId INTEGER NOT NULL,
      price INTEGER NOT NULL,
      discountPrice INTEGER,
      description TEXT NOT NULL DEFAULT '',
      metaTitle TEXT NOT NULL DEFAULT '',
      metaDescription TEXT NOT NULL DEFAULT '',
      specs TEXT NOT NULL DEFAULT '{}',
      featured INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (categoryId) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      productId INTEGER NOT NULL,
      url TEXT NOT NULL,
      "order" INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_themes (
      productId INTEGER NOT NULL,
      themeId INTEGER NOT NULL,
      PRIMARY KEY (productId, themeId),
      FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (themeId) REFERENCES themes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_cities (
      productId INTEGER NOT NULL,
      cityId INTEGER NOT NULL,
      PRIMARY KEY (productId, cityId),
      FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (cityId) REFERENCES cities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS benefits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'sparkle',
      "order" INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS visitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitorId TEXT NOT NULL UNIQUE,
      visits INTEGER NOT NULL DEFAULT 1,
      firstSeen TEXT NOT NULL DEFAULT (datetime('now')),
      lastSeen TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migrasi untuk database lama: tambahkan kolom SEO & warna bila belum ada.
  const SQLITE_MIGRATIONS = {
    site_settings: {
      siteUrl: "TEXT NOT NULL DEFAULT ''",
      seoTitle: "TEXT NOT NULL DEFAULT ''",
      seoDescription: "TEXT NOT NULL DEFAULT ''",
      seoKeywords: "TEXT NOT NULL DEFAULT ''",
      seoOgImageUrl: "TEXT NOT NULL DEFAULT ''",
      faviconUrl: "TEXT NOT NULL DEFAULT ''",
      seoTwitterHandle: "TEXT NOT NULL DEFAULT ''",
      seoGoogleVerification: "TEXT NOT NULL DEFAULT ''",
      seoBingVerification: "TEXT NOT NULL DEFAULT ''",
      seoIndex: 'INTEGER NOT NULL DEFAULT 1',
      themePrimary: "TEXT NOT NULL DEFAULT '#2F5D4E'",
      themePrimaryDark: "TEXT NOT NULL DEFAULT '#244A3E'",
      themeAccent: "TEXT NOT NULL DEFAULT '#C86B52'",
      themeBackground: "TEXT NOT NULL DEFAULT '#FAF8F4'",
      themeSurface: "TEXT NOT NULL DEFAULT '#FFFFFF'",
      themeInk: "TEXT NOT NULL DEFAULT '#2C2C2A'",
      themeMuted: "TEXT NOT NULL DEFAULT '#6A6A64'",
      themeWhatsApp: "TEXT NOT NULL DEFAULT '#3D7A5A'",
      waOrderTemplate: "TEXT NOT NULL DEFAULT ''",
      waInquiryTemplate: "TEXT NOT NULL DEFAULT ''",
    },
    categories: {
      description: "TEXT NOT NULL DEFAULT ''",
      metaTitle: "TEXT NOT NULL DEFAULT ''",
      metaDescription: "TEXT NOT NULL DEFAULT ''",
    },
    products: {
      metaTitle: "TEXT NOT NULL DEFAULT ''",
      metaDescription: "TEXT NOT NULL DEFAULT ''",
    },
  };
  for (const [table, columns] of Object.entries(SQLITE_MIGRATIONS)) {
    const existingCols = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [col, def] of Object.entries(columns)) {
      if (!existingCols.has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  }

  const row = db.prepare('SELECT id FROM site_settings WHERE id = 1').get();
  if (!row) db.prepare('INSERT INTO site_settings (id) VALUES (1)').run();
}

export function all(sql, ...params) {
  return exclusive(() => db.prepare(sql).all(...params));
}

export function get(sql, ...params) {
  return exclusive(() => db.prepare(sql).get(...params) ?? null);
}

export function run(sql, ...params) {
  return exclusive(() => db.prepare(sql).run(...params));
}

export function tx(fn) {
  const exec = async () => {
    db.exec('BEGIN');
    try {
      const result = await txContext.run(true, fn);
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };
  const p = queue.then(exec, exec);
  queue = p.then(() => {}, () => {});
  return p;
}

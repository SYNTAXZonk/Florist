import mysql from 'mysql2/promise';
import { AsyncLocalStorage } from 'node:async_hooks';

const txStore = new AsyncLocalStorage();
let pool = null;

function dbName() {
  const name = process.env.DB_NAME || 'florist';
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error('DB_NAME hanya boleh berisi huruf, angka, dan underscore');
  }
  return name;
}

function baseConfig() {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  };
}

function getPool() {
  if (pool) return pool;
  pool = mysql.createPool({
    ...baseConfig(),
    database: dbName(),
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
  });
  return pool;
}

export async function initDb() {
  const name = dbName();
  const boot = await mysql.createConnection(baseConfig());
  try {
    await boot.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } catch (err) {
    // Di hosting bersama (mis. cPanel) user DB umumnya tidak punya izin CREATE DATABASE,
    // dan database-nya memang sudah dibuat manual lewat panel. Kegagalan di sini tidak fatal:
    // bila database benar-benar belum ada, query berikutnya akan gagal dengan pesan yang jelas.
    console.warn(`CREATE DATABASE dilewati (${err.code || err.message}) — memakai database yang sudah ada: ${name}`);
  } finally {
    await boot.end();
  }

  const p = getPool();
  await p.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      passwordHash VARCHAR(255) NOT NULL,
      name VARCHAR(255) NOT NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      id INT PRIMARY KEY,
      brandName VARCHAR(255) NOT NULL DEFAULT 'Bunga Harum Florist',
      tagline VARCHAR(500) NOT NULL DEFAULT '',
      logoUrl TEXT,
      heroTitle VARCHAR(500) NOT NULL DEFAULT '',
      heroSubtitle TEXT,
      heroImageUrl TEXT,
      heroCtaText VARCHAR(255) NOT NULL DEFAULT '',
      heroCtaLink VARCHAR(500) NOT NULL DEFAULT '',
      promoText VARCHAR(500) NOT NULL DEFAULT '',
      aboutTitle VARCHAR(255) NOT NULL DEFAULT '',
      aboutContent MEDIUMTEXT,
      aboutImageUrl TEXT,
      whatsapp VARCHAR(50) NOT NULL DEFAULT '',
      whatsappDisplay VARCHAR(50) NOT NULL DEFAULT '',
      email VARCHAR(255) NOT NULL DEFAULT '',
      address VARCHAR(500) NOT NULL DEFAULT '',
      openingHours VARCHAR(255) NOT NULL DEFAULT '',
      instagram VARCHAR(500) NOT NULL DEFAULT '',
      facebook VARCHAR(500) NOT NULL DEFAULT '',
      footerNote VARCHAR(500) NOT NULL DEFAULT '',
      siteUrl VARCHAR(500) NOT NULL DEFAULT '',
      seoTitle VARCHAR(255) NOT NULL DEFAULT '',
      seoDescription TEXT,
      seoKeywords VARCHAR(500) NOT NULL DEFAULT '',
      seoOgImageUrl TEXT,
      faviconUrl TEXT,
      seoTwitterHandle VARCHAR(100) NOT NULL DEFAULT '',
      seoGoogleVerification VARCHAR(200) NOT NULL DEFAULT '',
      seoBingVerification VARCHAR(200) NOT NULL DEFAULT '',
      seoIndex TINYINT(1) NOT NULL DEFAULT 1,
      themePrimary VARCHAR(7) NOT NULL DEFAULT '#2F5D4E',
      themePrimaryDark VARCHAR(7) NOT NULL DEFAULT '#244A3E',
      themeAccent VARCHAR(7) NOT NULL DEFAULT '#C86B52',
      themeBackground VARCHAR(7) NOT NULL DEFAULT '#FAF8F4',
      themeSurface VARCHAR(7) NOT NULL DEFAULT '#FFFFFF',
      themeInk VARCHAR(7) NOT NULL DEFAULT '#2C2C2A',
      themeMuted VARCHAR(7) NOT NULL DEFAULT '#6A6A64',
      themeWhatsApp VARCHAR(7) NOT NULL DEFAULT '#3D7A5A',
      waOrderTemplate TEXT,
      waInquiryTemplate TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query('INSERT IGNORE INTO site_settings (id) VALUES (1)');

  await p.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL UNIQUE,
      imageUrl TEXT,
      description TEXT,
      metaTitle VARCHAR(255) NOT NULL DEFAULT '',
      metaDescription TEXT,
      \`order\` INT NOT NULL DEFAULT 0,
      active TINYINT(1) NOT NULL DEFAULT 1,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS themes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL UNIQUE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS cities (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL UNIQUE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL UNIQUE,
      categoryId INT NOT NULL,
      price BIGINT NOT NULL,
      discountPrice BIGINT NULL,
      description TEXT,
      metaTitle VARCHAR(255) NOT NULL DEFAULT '',
      metaDescription TEXT,
      specs TEXT,
      featured TINYINT(1) NOT NULL DEFAULT 0,
      active TINYINT(1) NOT NULL DEFAULT 1,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (categoryId) REFERENCES categories(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS product_images (
      id INT AUTO_INCREMENT PRIMARY KEY,
      productId INT NOT NULL,
      url TEXT NOT NULL,
      \`order\` INT NOT NULL DEFAULT 0,
      FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS product_themes (
      productId INT NOT NULL,
      themeId INT NOT NULL,
      PRIMARY KEY (productId, themeId),
      FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (themeId) REFERENCES themes(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS product_cities (
      productId INT NOT NULL,
      cityId INT NOT NULL,
      PRIMARY KEY (productId, cityId),
      FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (cityId) REFERENCES cities(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS benefits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      icon VARCHAR(100) NOT NULL DEFAULT 'sparkle',
      \`order\` INT NOT NULL DEFAULT 0,
      active TINYINT(1) NOT NULL DEFAULT 1
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      rating INT NOT NULL DEFAULT 5,
      active TINYINT(1) NOT NULL DEFAULT 1,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS visitors (
      id INT AUTO_INCREMENT PRIMARY KEY,
      visitorId VARCHAR(64) NOT NULL UNIQUE,
      visits INT NOT NULL DEFAULT 1,
      firstSeen DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      lastSeen DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // Migrasi untuk database lama: tambahkan kolom SEO & warna bila belum ada.
  const MYSQL_MIGRATIONS = {
    site_settings: {
      siteUrl: "VARCHAR(500) NOT NULL DEFAULT ''",
      seoTitle: "VARCHAR(255) NOT NULL DEFAULT ''",
      seoDescription: 'TEXT',
      seoKeywords: "VARCHAR(500) NOT NULL DEFAULT ''",
      seoOgImageUrl: 'TEXT',
      faviconUrl: 'TEXT',
      seoTwitterHandle: "VARCHAR(100) NOT NULL DEFAULT ''",
      seoGoogleVerification: "VARCHAR(200) NOT NULL DEFAULT ''",
      seoBingVerification: "VARCHAR(200) NOT NULL DEFAULT ''",
      seoIndex: 'TINYINT(1) NOT NULL DEFAULT 1',
      themePrimary: "VARCHAR(7) NOT NULL DEFAULT '#2F5D4E'",
      themePrimaryDark: "VARCHAR(7) NOT NULL DEFAULT '#244A3E'",
      themeAccent: "VARCHAR(7) NOT NULL DEFAULT '#C86B52'",
      themeBackground: "VARCHAR(7) NOT NULL DEFAULT '#FAF8F4'",
      themeSurface: "VARCHAR(7) NOT NULL DEFAULT '#FFFFFF'",
      themeInk: "VARCHAR(7) NOT NULL DEFAULT '#2C2C2A'",
      themeMuted: "VARCHAR(7) NOT NULL DEFAULT '#6A6A64'",
      themeWhatsApp: "VARCHAR(7) NOT NULL DEFAULT '#3D7A5A'",
      waOrderTemplate: 'TEXT',
      waInquiryTemplate: 'TEXT',
    },
    categories: {
      description: 'TEXT',
      metaTitle: "VARCHAR(255) NOT NULL DEFAULT ''",
      metaDescription: 'TEXT',
    },
    products: {
      metaTitle: "VARCHAR(255) NOT NULL DEFAULT ''",
      metaDescription: 'TEXT',
    },
  };
  for (const [table, columns] of Object.entries(MYSQL_MIGRATIONS)) {
    const [existingRows] = await p.query(`SHOW COLUMNS FROM \`${table}\``);
    const have = new Set(existingRows.map((c) => c.Field));
    for (const [col, def] of Object.entries(columns)) {
      if (!have.has(col)) await p.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
    }
  }
}

function normalize(params) {
  return params.map((v) => (v === undefined ? null : v));
}

function executor() {
  return txStore.getStore() || getPool();
}

export async function all(sql, ...params) {
  const [rows] = await executor().execute(sql, normalize(params));
  return rows;
}

export async function get(sql, ...params) {
  const [rows] = await executor().execute(sql, normalize(params));
  return rows[0] || null;
}

export async function run(sql, ...params) {
  const [result] = await executor().execute(sql, normalize(params));
  return { lastInsertRowid: result.insertId, changes: result.affectedRows };
}

// Query di dalam callback memakai koneksi transaksi yang sama (per async context),
// request lain tetap memakai pool sehingga transaksi atomik dan tidak saling bercampur.
export async function tx(fn) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await txStore.run(conn, fn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

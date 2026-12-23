// DB driver dipilih lewat env DB_DRIVER:
// - sqlite (default): node:sqlite, cocok untuk lokal/dev
// - mysql: mysql2/promise, untuk deploy/server produksi

const driver = (process.env.DB_DRIVER || 'sqlite').toLowerCase();
const impl = driver === 'mysql'
  ? await import('./db-mysql.js')
  : await import('./db-sqlite.js');

export const db = impl.db || null;
export const initDb = impl.initDb;
export const all = impl.all;
export const get = impl.get;
export const run = impl.run;
export const tx = impl.tx;

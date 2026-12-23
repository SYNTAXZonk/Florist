import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const uploadDir = path.resolve('uploads');
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif']);
// Nama file hanya dari karakter aman; tidak boleh ada pemisah path atau "..".
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function safePath(name) {
  if (!SAFE_NAME.test(name) || name.includes('..')) return null;
  const full = path.resolve(uploadDir, name);
  if (path.dirname(full) !== uploadDir) return null;
  return full;
}

// Daftar semua gambar yang sudah diupload (terbaru dulu) beserta ukuran & dimensinya.
router.get('/', async (_req, res, next) => {
  try {
    if (!fs.existsSync(uploadDir)) return res.json({ items: [], totalSize: 0 });
    const names = fs.readdirSync(uploadDir)
      .filter((name) => IMAGE_EXTS.has(path.extname(name).toLowerCase()) && SAFE_NAME.test(name));
    const items = await Promise.all(names.map(async (name) => {
      const full = path.join(uploadDir, name);
      let stat;
      try { stat = fs.statSync(full); } catch { return null; }
      if (!stat.isFile()) return null;
      let width = null, height = null, format = path.extname(name).slice(1).toLowerCase();
      try {
        const meta = await sharp(full, { limitInputPixels: 50_000_000 }).metadata();
        width = meta.width ?? null;
        height = meta.height ?? null;
        format = meta.format || format;
      } catch { /* file lama/rusak tetap ditampilkan tanpa dimensi */ }
      return {
        name,
        url: `/uploads/${name}`,
        size: stat.size,
        width,
        height,
        format,
        updatedAt: stat.mtime.toISOString(),
      };
    }));
    const list = items.filter(Boolean).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ items: list, totalSize: list.reduce((sum, i) => sum + i.size, 0), count: list.length });
  } catch (err) {
    next(err);
  }
});

// Hapus satu file dari pustaka. Hanya nama file polos yang valid yang diterima.
router.delete('/:name', (req, res) => {
  const name = req.params.name;
  const full = safePath(name);
  if (!full || !IMAGE_EXTS.has(path.extname(name).toLowerCase())) {
    return res.status(400).json({ message: 'Nama file tidak valid' });
  }
  if (!fs.existsSync(full)) return res.status(404).json({ message: 'File tidak ditemukan' });
  fs.unlinkSync(full);
  res.json({ ok: true, name });
});

export default router;

import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import sharp from 'sharp';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const uploadDir = path.resolve('uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// Tentukan format dari MIME + verifikasi signature file, bukan dari nama file pengguna.
// Semua gambar yang lolos validasi kemudian dioptimasi server menjadi WebP (resize + kompresi),
// sehingga ukuran file di disk dan yang diunduh pengunjung jauh lebih kecil.
const ALLOWED = {
  'image/jpeg': { valid: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { valid: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  'image/gif': { valid: (b) => b.toString('ascii', 0, 3) === 'GIF' },
  'image/webp': { valid: (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
  'image/avif': { valid: (b) => b.toString('ascii', 4, 8) === 'ftyp' && /^avi[fs]$/.test(b.toString('ascii', 8, 12)) },
};

const MAX_DIMENSION = 1920;
const WEBP_QUALITY = 80;
// Batasi piksel input untuk mencegah dekompresi gambar raksasa (zip bomb).
const MAX_PIXELS = 50_000_000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

router.post('/', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'File tidak ditemukan' });
    const spec = ALLOWED[req.file.mimetype];
    if (!spec || !spec.valid(req.file.buffer)) {
      return res.status(400).json({ message: 'File harus berupa gambar JPG, PNG, GIF, WEBP, atau AVIF yang valid' });
    }

    let result;
    try {
      const meta = await sharp(req.file.buffer, { limitInputPixels: MAX_PIXELS })
        .metadata()
        .catch(() => null);
      const animated = !!meta?.animated;
      result = await sharp(req.file.buffer, { limitInputPixels: MAX_PIXELS, failOn: 'warning' })
        .rotate() // terapkan orientasi EXIF, lalu metadata dibuang
        .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY, ...(animated ? { animated: true } : {}) })
        .toBuffer({ resolveWithObject: true });
    } catch {
      return res.status(400).json({ message: 'File gambar tidak valid atau rusak' });
    }

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
    fs.writeFileSync(path.join(uploadDir, filename), result.data, { flag: 'wx' });
    res.json({
      url: `/uploads/${filename}`,
      format: 'webp',
      width: result.info.width,
      height: result.info.height,
      size: result.info.size,
      originalSize: req.file.buffer.length,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

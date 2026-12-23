// Rate limiter sederhana berbasis IP (dalam memori).
// Cukup untuk melambatkan brute force pada proses single-instance.
const hits = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of hits) if (rec.reset < now) hits.delete(key);
}, 60_000).unref();

export function rateLimit({ windowMs = 15 * 60 * 1000, max = 10, skipSuccessfulRequests = true } = {}) {
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let rec = hits.get(key);
    if (!rec || rec.reset < now) {
      rec = { count: 0, reset: now + windowMs };
      hits.set(key, rec);
    }
    rec.count += 1;
    if (rec.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((rec.reset - now) / 1000)));
      return res.status(429).json({ message: 'Terlalu banyak percobaan login. Coba lagi beberapa menit.' });
    }
    if (skipSuccessfulRequests) {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          rec.count = Math.max(0, rec.count - 1);
          if (rec.count === 0) hits.delete(key);
        }
      });
    }
    next();
  };
}

import './env.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { initDb, get, all, run, tx } from './db.js';

await initDb();

const adminEmail = process.env.ADMIN_EMAIL || 'admin@bungaharum.id';
const generatedPass = !process.env.ADMIN_PASSWORD;
const adminPass = process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
const adminName = process.env.ADMIN_NAME || 'Admin';
if (generatedPass) {
  console.warn('[seed] ADMIN_PASSWORD tidak di-set. Password acak dibuat; simpan baik-baik.');
}

const existingAdmin = await get('SELECT id FROM admins LIMIT 1');
if (!existingAdmin) {
  const hash = bcrypt.hashSync(adminPass, 12);
  await run('INSERT INTO admins (email, passwordHash, name) VALUES (?, ?, ?)', adminEmail, hash, adminName);
  if (generatedPass) console.log(`Admin dibuat: ${adminEmail} / ${adminPass} (simpan password ini sekarang)`);
  else console.log(`Admin dibuat: ${adminEmail} (password dari ADMIN_PASSWORD)`);
} else {
  console.log('Admin sudah ada, lewati.');
}

// Ensure settings
const s = await get('SELECT id FROM site_settings WHERE id = 1');
if (!s) await run('INSERT INTO site_settings (id) VALUES (1)');

// Only seed content if no categories
const catCount = (await get('SELECT COUNT(*) as c FROM categories')).c;
if (catCount > 0) {
  console.log('Data sudah ada, seed konten dilewati.');
  process.exit(0);
}

await tx(async () => {
  await run(`UPDATE site_settings SET
    brandName=?, tagline=?, heroTitle=?, heroSubtitle=?, heroImageUrl=?, heroCtaText=?, promoText=?,
    aboutTitle=?, aboutContent=?, aboutImageUrl=?, whatsapp=?, whatsappDisplay=?, email=?, address=?, openingHours=?, instagram=?, facebook=?, footerNote=?
    WHERE id=1`,
    'Bunga Harum Florist',
    'Rangkaian bunga segar untuk setiap momen.',
    'Sampaikan pesanmu lewat rangkaian yang tepat',
    'Dari papan ucapan sampai buket hadiah — kami rangkai dengan bunga segar pilihan dan kirim tepat waktu ke tujuan Anda.',
    'https://images.unsplash.com/photo-1487530811176-3780de880c2d?auto=format&fit=crop&w=1600&q=80',
    'Pesan via WhatsApp',
    'Rangkaian segar, dikerjakan hari ini. Gratis konsultasi ucapan.',
    'Tentang Bunga Harum',
    'Bunga Harum Florist merangkai bunga untuk momen yang tidak bisa diwakili kata-kata biasa. Setiap pesanan dikerjakan langsung oleh perangkai kami dengan bunga segar pilihan pasar pagi.\n\nKami melayani papan bunga, standing flower, buket, bunga meja, hingga paket duka cita. Butuh desain atau ucapan khusus? Tinggal sampaikan — kami sesuaikan.',
    'https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?auto=format&fit=crop&w=1200&q=80',
    '6281234567890',
    '0812-3456-7890',
    'halo@bungaharum.id',
    'Jakarta Selatan (melayani kirim se-Jabodetabek & kota lain)',
    'Setiap hari, 08.00 – 21.00 WIB',
    'https://instagram.com/',
    'https://facebook.com/',
    'Rangkaian bunga segar, dirangkai dengan hati.'
  );

  const categories = [
    ['Bunga Papan', 'bunga-papan', 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=900&q=80', 1],
    ['Standing Flower', 'standing-flower', 'https://images.unsplash.com/photo-1508610048659-a06b669e3321?auto=format&fit=crop&w=900&q=80', 2],
    ['Buket Bunga', 'buket-bunga', 'https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=900&q=80', 3],
    ['Bunga Meja', 'bunga-meja', 'https://images.unsplash.com/photo-1455659817273-f96807779a8a?auto=format&fit=crop&w=900&q=80', 4],
  ];
  for (const [name, slug, imageUrl, order] of categories) {
    await run('INSERT INTO categories (name, slug, imageUrl, `order`, active) VALUES (?, ?, ?, ?, 1)', name, slug, imageUrl, order);
  }

  const themes = [
    ['Ucapan Selamat', 'ucapan-selamat'],
    ['Duka Cita', 'duka-cita'],
    ['Pernikahan', 'pernikahan'],
  ];
  for (const [name, slug] of themes) await run('INSERT INTO themes (name, slug) VALUES (?, ?)', name, slug);

  const cities = ['Jakarta', 'Bogor', 'Depok', 'Tangerang', 'Bekasi', 'Bandung'];
  for (const name of cities) {
    const slug = name.toLowerCase().replace(/\s+/g, '-');
    await run('INSERT INTO cities (name, slug) VALUES (?, ?)', name, slug);
  }

  const benefits = [
    ['Bunga segar pilihan', 'Dirangkai dari bunga pasar pagi agar lebih segar dan tahan lebih lama.', 'flower-2', 1],
    ['Bisa custom ucapan & warna', 'Tentukan warna, model, dan tulisan papan sesuai kebutuhan acara.', 'palette', 2],
    ['Proses cepat', 'Pesanan dikerjakan di hari yang sama, tergantung jenis rangkaian.', 'clock-3', 3],
    ['Kirim ke banyak kota', 'Pengiriman area Jabodetabek dan kota lain di Indonesia.', 'map-pin', 4],
  ];
  for (const [title, description, icon, order] of benefits) {
    await run('INSERT INTO benefits (title, description, icon, `order`, active) VALUES (?, ?, ?, ?, 1)', title, description, icon, order);
  }

  const products = [
    {
      name: 'Papan Bunga Selamat & Sukses', slug: 'papan-bunga-selamat-sukses', cat: 'bunga-papan', price: 750000, discount: 650000,
      desc: 'Papan bunga ucapan selamat untuk pembukaan, promosi, atau peresmian. Warna dan tulisan bisa disesuaikan.',
      specs: { ukuran: '2 x 1,25 m', bunga: 'Bunga segar & aster', pengerjaan: '2–4 jam', pengiriman: 'Gratis ongkir area tertentu' },
      images: ['https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=1200&q=80'],
      themes: ['ucapan-selamat'], cities: ['jakarta', 'bekasi', 'depok', 'tangerang'], featured: 1,
    },
    {
      name: 'Papan Duka Cita Putih', slug: 'papan-duka-cita-putih', cat: 'bunga-papan', price: 850000, discount: 750000,
      desc: 'Rangkaian papan duka cita bernuansa putih yang tenang dan hormat. Tersedia pilihan ukuran.',
      specs: { ukuran: '2 x 1,25 m', bunga: 'Krisan putih & bunga segar', pengerjaan: '2–4 jam', pengiriman: 'Gratis ongkir area tertentu' },
      images: ['https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?auto=format&fit=crop&w=1200&q=80'],
      themes: ['duka-cita'], cities: ['jakarta', 'bogor', 'depok', 'tangerang', 'bekasi'], featured: 1,
    },
    {
      name: 'Standing Flower Hangat', slug: 'standing-flower-hangat', cat: 'standing-flower', price: 950000, discount: 850000,
      desc: 'Standing flower dengan paduan warna hangat untuk ucapan selamat atau pembukaan toko.',
      specs: { tinggi: '± 150–180 cm', bunga: 'Mawar, lily, aster, daun segar', pengerjaan: '3–5 jam', pengiriman: 'Tersedia same day' },
      images: ['https://images.unsplash.com/photo-1508610048659-a06b669e3321?auto=format&fit=crop&w=1200&q=80'],
      themes: ['ucapan-selamat'], cities: ['jakarta', 'tangerang', 'bekasi'], featured: 1,
    },
    {
      name: 'Standing Flower Duka', slug: 'standing-flower-duka', cat: 'standing-flower', price: 1100000, discount: 990000,
      desc: 'Standing flower nuansa putih untuk menyampaikan belasungkawa dengan sikap yang tenang.',
      specs: { tinggi: '± 150–180 cm', bunga: 'Lily, krisan, mawar putih', pengerjaan: '3–5 jam', pengiriman: 'Tersedia same day' },
      images: ['https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=1200&q=80'],
      themes: ['duka-cita'], cities: ['jakarta', 'bogor', 'depok', 'bekasi'], featured: 0,
    },
    {
      name: 'Buket Mawar Merah', slug: 'buket-mawar-merah', cat: 'buket-bunga', price: 550000, discount: 450000,
      desc: 'Buket mawar merah klasik untuk hadiah ulang tahun, wisuda, atau ungkapan sayang.',
      specs: { isi: '10–15 tangkai mawar', kemasan: 'Wrapping premium + pita', pengerjaan: '1–2 jam', pengiriman: 'Same day tersedia' },
      images: ['https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=1200&q=80'],
      themes: ['ucapan-selamat', 'pernikahan'], cities: ['jakarta', 'depok', 'tangerang', 'bekasi'], featured: 1,
    },
    {
      name: 'Buket Mix Pastel', slug: 'buket-mix-pastel', cat: 'buket-bunga', price: 480000, discount: 420000,
      desc: 'Paduan bunga warna pastel yang lembut. Cocok untuk wisuda, ulang tahun, atau sekadar memberi kabar baik.',
      specs: { isi: 'Mawar, aster, bunga musiman', kemasan: 'Wrapping kertas premium', pengerjaan: '1–2 jam', pengiriman: 'Same day tersedia' },
      images: ['https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=1200&q=80'],
      themes: ['ucapan-selamat'], cities: ['jakarta', 'bandung', 'bekasi'], featured: 0,
    },
    {
      name: 'Bunga Meja Rustic', slug: 'bunga-meja-rustic', cat: 'bunga-meja', price: 450000, discount: null,
      desc: 'Rangkaian meja dengan nuansa rustic hangat untuk ruang tamu, meja kerja, atau hadiah pindahan rumah.',
      specs: { ukuran: 'Vas sedang', bunga: 'Bunga musiman segar', pengerjaan: '1–3 jam', pengiriman: 'Jabodetabek' },
      images: ['https://images.unsplash.com/photo-1455659817273-f96807779a8a?auto=format&fit=crop&w=1200&q=80'],
      themes: ['ucapan-selamat'], cities: ['jakarta', 'bogor', 'depok'], featured: 0,
    },
    {
      name: 'Bunga Meja Putih Elegan', slug: 'bunga-meja-putih-elegan', cat: 'bunga-meja', price: 500000, discount: 450000,
      desc: 'Rangkaian meja bernuansa putih yang rapi dan elegan, cocok untuk acara formal maupun simpati.',
      specs: { ukuran: 'Vas sedang', bunga: 'Mawar putih & baby breath', pengerjaan: '1–3 jam', pengiriman: 'Jabodetabek' },
      images: ['https://images.unsplash.com/photo-1487530811176-3780de880c2d?auto=format&fit=crop&w=1200&q=80'],
      themes: ['duka-cita', 'pernikahan'], cities: ['jakarta', 'tangerang', 'bekasi'], featured: 0,
    },
  ];

  const catMap = Object.fromEntries((await all('SELECT id, slug FROM categories')).map((c) => [c.slug, c.id]));
  const themeMap = Object.fromEntries((await all('SELECT id, slug FROM themes')).map((t) => [t.slug, t.id]));
  const cityMap = Object.fromEntries((await all('SELECT id, slug FROM cities')).map((c) => [c.slug, c.id]));

  for (const p of products) {
    const info = await run(
      `INSERT INTO products (name, slug, categoryId, price, discountPrice, description, specs, featured, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      p.name, p.slug, catMap[p.cat], p.price, p.discount, p.desc, JSON.stringify(p.specs), p.featured ? 1 : 0
    );
    const id = Number(info.lastInsertRowid);
    for (let i = 0; i < p.images.length; i += 1) {
      await run('INSERT INTO product_images (productId, url, `order`) VALUES (?, ?, ?)', id, p.images[i], i);
    }
    for (const t of p.themes) {
      if (themeMap[t]) await run('INSERT INTO product_themes (productId, themeId) VALUES (?, ?)', id, themeMap[t]);
    }
    for (const c of p.cities) {
      if (cityMap[c]) await run('INSERT INTO product_cities (productId, cityId) VALUES (?, ?)', id, cityMap[c]);
    }
  }

  const reviews = [
    ['Rina A.', 'Papan bunganya rapi dan sampai tepat waktu. Adminnya juga bantu pilihin kata-kata ucapan.', 5],
    ['Dimas P.', 'Pesan standing flower untuk acara kantor, hasilnya bagus dan segar. Prosesnya cepat.', 5],
    ['Sari W.', 'Buketnya cantik, warnanya sesuai request. Penerima suka banget.', 5],
  ];
  for (const [name, content, rating] of reviews) {
    await run('INSERT INTO reviews (name, content, rating, active) VALUES (?, ?, ?, 1)', name, content, rating);
  }
});

console.log('Seed selesai.');
process.exit(0);

import { all, get } from './db.js';

// ===== Helper umum =====
const DEFAULT_BRAND = 'Bunga Harum Florist';
const DEFAULT_TAGLINE = 'Rangkaian bunga segar untuk setiap momen.';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function plain(value) {
  return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function truncate(value, max = 160) {
  const text = plain(value);
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

export function baseUrl(settings, req) {
  const configured = String(settings?.siteUrl || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(configured)) return configured;
  const envUrl = String(process.env.SITE_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(envUrl)) return envUrl;
  return `${req.protocol}://${req.get('host')}`;
}

export function absoluteUrl(base, value) {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith('/')) return `${base}${v}`;
  return '';
}

function str(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function toLastmod(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString();
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)) return `${text.replace(' ', 'T')}Z`;
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return text;
  return '';
}

// ===== Structured data (schema.org) =====
export function businessSchema(settings, base) {
  const brand = str(settings.brandName, DEFAULT_BRAND);
  const socials = [settings.instagram, settings.facebook].map((v) => str(v)).filter((v) => /^https?:\/\//i.test(v));
  const image = absoluteUrl(base, settings.logoUrl || settings.heroImageUrl || settings.seoOgImageUrl);
  const node = {
    '@type': 'Florist',
    '@id': `${base}/#business`,
    name: brand,
    url: `${base}/`,
    description: truncate(settings.seoDescription || settings.heroSubtitle || settings.tagline || DEFAULT_TAGLINE, 300),
    currenciesAccepted: 'IDR',
    paymentAccepted: 'Cash, Bank Transfer, QRIS',
  };
  if (image) node.image = image;
  if (str(settings.logoUrl)) node.logo = absoluteUrl(base, settings.logoUrl);
  const phoneDigits = str(settings.whatsapp).replace(/[^0-9]/g, '');
  if (phoneDigits) node.telephone = `+${phoneDigits}`;
  if (str(settings.email)) node.email = str(settings.email);
  if (str(settings.address)) {
    node.address = { '@type': 'PostalAddress', streetAddress: str(settings.address), addressCountry: 'ID' };
  }
  if (socials.length) node.sameAs = socials;
  if (str(settings.openingHours)) node.description += `. ${str(settings.openingHours)}`;
  return node;
}

export function websiteSchema(settings, base) {
  const brand = str(settings.brandName, DEFAULT_BRAND);
  return {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: brand,
    url: `${base}/`,
    inLanguage: 'id-ID',
    publisher: { '@id': `${base}/#business` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${base}/katalog?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbSchema(base, items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${base}${item.path}`,
    })),
  };
}

export function productSchema(product, category, images, settings, base) {
  const brand = str(settings.brandName, DEFAULT_BRAND);
  const url = `${base}/produk/${product.slug}`;
  const effective = product.discountPrice && product.discountPrice < product.price ? product.discountPrice : product.price;
  const desc = truncate(product.metaDescription || product.description || `${product.name} dari ${brand}, dirangkai dengan bunga segar dan siap kirim.`, 500);
  const imgs = images.map((u) => absoluteUrl(base, u)).filter(Boolean);
  if (!imgs.length) {
    const fallback = absoluteUrl(base, settings.seoOgImageUrl || settings.heroImageUrl);
    if (fallback) imgs.push(fallback);
  }
  const node = {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    description: desc,
    url,
    category: category?.name || undefined,
    brand: { '@type': 'Brand', name: brand },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'IDR',
      price: String(effective),
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${base}/#business` },
    },
  };
  if (imgs.length) node.image = imgs;
  return node;
}

function graph(nodes) {
  const list = nodes.filter(Boolean);
  return { '@context': 'https://schema.org', '@graph': list };
}

// ===== Head HTML =====
function buildHead({ settings, base, title, description, keywords, robots, canonicalPath, image, type = 'website', jsonLd = [], extras = [] }) {
  const brand = str(settings.brandName, DEFAULT_BRAND);
  const canonical = `${base}${canonicalPath || '/'}`;
  const imageAbs = absoluteUrl(base, image) || absoluteUrl(base, settings.seoOgImageUrl) || absoluteUrl(base, settings.heroImageUrl);
  const twitter = str(settings.seoTwitterHandle);
  const themeColor = str(settings.themePrimary, '#2F5D4E');
  const faviconAbs = absoluteUrl(base, settings.faviconUrl);
  const lines = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    keywords ? `<meta name="keywords" content="${esc(keywords)}" />` : '',
    `<meta name="robots" content="${esc(robots)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta name="application-name" content="${esc(brand)}" />`,
    `<meta name="theme-color" content="${esc(themeColor)}" />`,
    faviconAbs ? `<link rel="icon" href="${esc(faviconAbs)}" />` : `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`,
    `<meta property="og:locale" content="id_ID" />`,
    `<meta property="og:site_name" content="${esc(brand)}" />`,
    `<meta property="og:type" content="${esc(type)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    imageAbs ? `<meta property="og:image" content="${esc(imageAbs)}" />` : '',
    imageAbs ? `<meta property="og:image:alt" content="${esc(title)}" />` : '',
    `<meta name="twitter:card" content="${imageAbs ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    imageAbs ? `<meta name="twitter:image" content="${esc(imageAbs)}" />` : '',
    twitter ? `<meta name="twitter:site" content="${esc(twitter)}" />` : '',
    twitter ? `<meta name="twitter:creator" content="${esc(twitter)}" />` : '',
    str(settings.seoGoogleVerification) ? `<meta name="google-site-verification" content="${esc(settings.seoGoogleVerification)}" />` : '',
    str(settings.seoBingVerification) ? `<meta name="msvalidate.01" content="${esc(settings.seoBingVerification)}" />` : '',
    ...extras.map(([attr, key, content]) => (content ? `<meta ${attr}="${esc(key)}" content="${esc(content)}" />` : '')),
  ];
  const clean = jsonLd.filter(Boolean);
  const json = clean.length ? `<script id="seo-jsonld" type="application/ld+json">${jsonForHtml(graph(clean))}</script>` : '';
  return `${lines.filter(Boolean).join('\n    ')}\n    ${json}`;
}

function noscriptHtml({ brand, heading, text, links = [] }) {
  const nav = links.map((l) => `<a href="${esc(l.path)}">${esc(l.label)}</a>`).join(' · ');
  return `<noscript><div style="padding:24px;font-family:system-ui,sans-serif;max-width:720px;margin:0 auto"><h1>${esc(heading)}</h1><p>${esc(text)}</p><p>${esc(brand)} — ${nav}</p></div></noscript>`;
}

function defaultLinks() {
  return [
    { path: '/', label: 'Beranda' },
    { path: '/katalog', label: 'Katalog' },
    { path: '/tentang', label: 'Tentang' },
    { path: '/kontak', label: 'Kontak' },
  ];
}

// ===== Resolver halaman (dipakai server untuk inject meta ke HTML) =====
export async function resolvePageSeo(req) {
  const settings = (await get('SELECT * FROM site_settings WHERE id = 1')) || {};
  const brand = str(settings.brandName, DEFAULT_BRAND);
  const base = baseUrl(settings, req);
  const tagline = str(settings.tagline, DEFAULT_TAGLINE);
  const defaultKeywords = [brand, 'toko bunga', 'florist', 'papan bunga', 'standing flower', 'buket bunga', 'bunga meja', 'kirim bunga'].join(', ');
  const defaultImage = str(settings.seoOgImageUrl) || str(settings.heroImageUrl) || str(settings.logoUrl);
  const seoIndex = settings.seoIndex === undefined || settings.seoIndex === null ? true : !!Number(settings.seoIndex);
  const robotsIndex = seoIndex ? 'index,follow,max-image-preview:large' : 'noindex,nofollow';
  const robotsNoIndex = 'noindex,nofollow';
  const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const pathname = safeDecode(req.path.replace(/\/+$/, '') || '/');
  const query = req.query || {};

  const result = (status, headData, ns) => ({ status, head: buildHead({ settings, base, ...headData }), noscript: ns });

  // Admin: jangan diindeks.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return result(200, {
      title: `Admin | ${brand}`,
      description: `Panel admin ${brand}.`,
      robots: 'noindex,nofollow',
      canonicalPath: pathname,
      jsonLd: [],
    }, '');
  }

  if (pathname === '/') {
    const title = str(settings.seoTitle) || `${brand} — ${tagline}`;
    const description = truncate(str(settings.seoDescription) || str(settings.heroSubtitle) || tagline, 160);
    const head = {
      title,
      description,
      keywords: str(settings.seoKeywords) || defaultKeywords,
      robots: robotsIndex,
      canonicalPath: '/',
      image: defaultImage,
      type: 'website',
      jsonLd: [businessSchema(settings, base), websiteSchema(settings, base)],
    };
    return result(200, head, noscriptHtml({
      brand, heading: str(settings.heroTitle, title),
      text: truncate(str(settings.heroSubtitle) || tagline, 300), links: defaultLinks(),
    }));
  }

  if (pathname === '/katalog') {
    const hasQuery = !!(str(query.q) || str(query.tema) || str(query.kota) || str(query.category));
    const products = await all('SELECT name, slug FROM products WHERE active = 1 ORDER BY createdAt DESC LIMIT 12');
    const itemList = products.length ? {
      '@type': 'ItemList',
      name: `Katalog ${brand}`,
      numberOfItems: products.length,
      itemListElement: products.map((p, i) => ({
        '@type': 'ListItem', position: i + 1, name: p.name, url: `${base}/produk/${p.slug}`,
      })),
    } : null;
    return result(200, {
      title: `Katalog Rangkaian Bunga | ${brand}`,
      description: truncate(`Jelajahi koleksi papan bunga, standing flower, buket, dan bunga meja dari ${brand}. ${tagline}`, 160),
      keywords: str(settings.seoKeywords) || defaultKeywords,
      robots: hasQuery ? 'noindex,follow' : robotsIndex,
      canonicalPath: '/katalog',
      image: defaultImage,
      jsonLd: [
        { '@type': 'CollectionPage', name: `Katalog ${brand}`, url: `${base}/katalog`, isPartOf: { '@id': `${base}/#website` } },
        breadcrumbSchema(base, [{ name: 'Beranda', path: '/' }, { name: 'Katalog', path: '/katalog' }]),
        itemList,
      ],
    }, noscriptHtml({
      brand, heading: 'Katalog Rangkaian Bunga',
      text: `Papan bunga, standing flower, buket, dan bunga meja dari ${brand}.`, links: defaultLinks(),
    }));
  }

  if (pathname.startsWith('/kategori/')) {
    const slug = pathname.slice('/kategori/'.length);
    const category = await get('SELECT * FROM categories WHERE slug = ? AND active = 1 LIMIT 1', slug);
    if (!category) {
      return result(404, {
        title: `Kategori Tidak Ditemukan | ${brand}`,
        description: 'Kategori yang Anda cari tidak tersedia.',
        robots: robotsNoIndex, canonicalPath: '/katalog', jsonLd: [],
      }, noscriptHtml({ brand, heading: 'Kategori tidak ditemukan', text: 'Kembali ke katalog untuk melihat koleksi kami.', links: defaultLinks() }));
    }
    const products = await all('SELECT name, slug FROM products WHERE active = 1 AND categoryId = ? ORDER BY createdAt DESC LIMIT 24', category.id);
    const description = truncate(
      str(category.metaDescription) || str(category.description) || `Pilih rangkaian ${category.name} yang sesuai dengan momen Anda di ${brand}. ${tagline}`,
      160
    );
    const itemList = products.length ? {
      '@type': 'ItemList',
      name: category.name,
      numberOfItems: products.length,
      itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: `${base}/produk/${p.slug}` })),
    } : null;
    return result(200, {
      title: str(category.metaTitle) || `Katalog ${category.name} | ${brand}`,
      description,
      keywords: str(settings.seoKeywords) || defaultKeywords,
      robots: str(query.q) ? 'noindex,follow' : robotsIndex,
      canonicalPath: `/kategori/${category.slug}`,
      image: str(category.imageUrl) || defaultImage,
      jsonLd: [
        { '@type': 'CollectionPage', name: category.name, url: `${base}/kategori/${category.slug}`, isPartOf: { '@id': `${base}/#website` } },
        breadcrumbSchema(base, [{ name: 'Beranda', path: '/' }, { name: 'Katalog', path: '/katalog' }, { name: category.name, path: `/kategori/${category.slug}` }]),
        itemList,
      ],
    }, noscriptHtml({
      brand, heading: str(category.metaTitle) || category.name,
      text: description, links: [...defaultLinks(), { path: `/kategori/${category.slug}`, label: category.name }],
    }));
  }

  if (pathname.startsWith('/produk/')) {
    const slug = pathname.slice('/produk/'.length);
    const product = slug ? await get(
      `SELECT p.*, c.name AS categoryName, c.slug AS categorySlug, c.active AS categoryActive
       FROM products p JOIN categories c ON c.id = p.categoryId
       WHERE p.slug = ? AND p.active = 1 LIMIT 1`, slug
    ) : null;
    if (!product || !Number(product.categoryActive)) {
      return result(404, {
        title: `Produk Tidak Ditemukan | ${brand}`,
        description: 'Produk yang Anda cari tidak tersedia atau sudah tidak dijual.',
        robots: robotsNoIndex, canonicalPath: '/katalog', jsonLd: [],
      }, noscriptHtml({ brand, heading: 'Produk tidak ditemukan', text: 'Lihat koleksi rangkaian bunga lain di katalog kami.', links: defaultLinks() }));
    }
    const images = await all('SELECT url FROM product_images WHERE productId = ? ORDER BY `order` ASC, id ASC', product.id);
    const category = { name: product.categoryName, slug: product.categorySlug };
    const effective = product.discountPrice && product.discountPrice < product.price ? product.discountPrice : product.price;
    const description = truncate(
      str(product.metaDescription) || str(product.description) || `${product.name} dari ${brand}. Rangkaian bunga segar untuk berbagai momen, pesan mudah via WhatsApp.`,
      160
    );
    return result(200, {
      title: str(product.metaTitle) || `${product.name} | ${brand}`,
      description,
      keywords: str(settings.seoKeywords) || defaultKeywords,
      robots: robotsIndex,
      canonicalPath: `/produk/${product.slug}`,
      image: str(images[0]?.url) || defaultImage,
      type: 'product',
      extras: [['property', 'product:price:amount', String(effective)], ['property', 'product:price:currency', 'IDR']],
      jsonLd: [
        productSchema(product, category, images.map((i) => i.url), settings, base),
        breadcrumbSchema(base, [
          { name: 'Beranda', path: '/' },
          { name: 'Katalog', path: '/katalog' },
          { name: category.name, path: `/kategori/${category.slug}` },
          { name: product.name, path: `/produk/${product.slug}` },
        ]),
      ],
    }, noscriptHtml({
      brand, heading: product.name, text: description,
      links: [...defaultLinks(), { path: `/produk/${product.slug}`, label: product.name }],
    }));
  }

  if (pathname === '/tentang') {
    const about = plain(settings.aboutContent);
    const description = truncate(about || `Kenali ${brand}, toko bunga yang merangkai setiap pesanan dengan tangan menggunakan bunga segar pilihan.`, 160);
    return result(200, {
      title: `Tentang Kami | ${brand}`,
      description,
      keywords: str(settings.seoKeywords) || defaultKeywords,
      robots: robotsIndex,
      canonicalPath: '/tentang',
      image: str(settings.aboutImageUrl) || defaultImage,
      jsonLd: [
        { '@type': 'AboutPage', name: `Tentang ${brand}`, url: `${base}/tentang`, isPartOf: { '@id': `${base}/#website` }, about: { '@id': `${base}/#business` } },
        breadcrumbSchema(base, [{ name: 'Beranda', path: '/' }, { name: 'Tentang', path: '/tentang' }]),
        businessSchema(settings, base),
      ],
    }, noscriptHtml({ brand, heading: str(settings.aboutTitle, `Tentang ${brand}`), text: description, links: defaultLinks() }));
  }

  if (pathname === '/kontak') {
    const description = truncate(
      `Hubungi ${brand}${str(settings.whatsappDisplay) ? ` di WhatsApp ${settings.whatsappDisplay}` : ' via WhatsApp'} untuk konsultasi dan pemesanan rangkaian bunga. ${str(settings.openingHours)}`,
      160
    );
    return result(200, {
      title: `Kontak & Pemesanan | ${brand}`,
      description,
      keywords: str(settings.seoKeywords) || defaultKeywords,
      robots: robotsIndex,
      canonicalPath: '/kontak',
      image: defaultImage,
      type: 'website',
      jsonLd: [
        { '@type': 'ContactPage', name: `Kontak ${brand}`, url: `${base}/kontak`, isPartOf: { '@id': `${base}/#website` }, about: { '@id': `${base}/#business` } },
        breadcrumbSchema(base, [{ name: 'Beranda', path: '/' }, { name: 'Kontak', path: '/kontak' }]),
        businessSchema(settings, base),
      ],
    }, noscriptHtml({ brand, heading: `Hubungi ${brand}`, text: description, links: defaultLinks() }));
  }

  return result(404, {
    title: `Halaman Tidak Ditemukan | ${brand}`,
    description: 'Halaman yang Anda cari tidak tersedia.',
    robots: 'noindex,follow',
    canonicalPath: '/',
    jsonLd: [],
  }, noscriptHtml({ brand, heading: 'Halaman tidak ditemukan', text: 'Kembali ke beranda untuk menjelajahi rangkaian bunga kami.', links: defaultLinks() }));
}

// ===== Sitemap, robots, manifest =====
export async function buildSitemap(req) {
  const settings = (await get('SELECT * FROM site_settings WHERE id = 1')) || {};
  const base = baseUrl(settings, req);
  const urls = [];
  const add = (path, lastmod, changefreq, priority) => urls.push({ loc: `${base}${path}`, lastmod: toLastmod(lastmod), changefreq, priority });
  const newestProduct = await get('SELECT MAX(updatedAt) AS d FROM products WHERE active = 1');
  const newestCategory = await get('SELECT MAX(createdAt) AS d FROM categories WHERE active = 1');

  add('/', newestProduct?.d || newestCategory?.d, 'daily', '1.0');
  add('/katalog', newestProduct?.d, 'daily', '0.9');
  add('/tentang', null, 'monthly', '0.5');
  add('/kontak', null, 'monthly', '0.5');

  const categories = await all('SELECT slug, createdAt FROM categories WHERE active = 1 ORDER BY `order` ASC, name ASC');
  for (const c of categories) add(`/kategori/${encodeURIComponent(c.slug)}`, c.createdAt, 'weekly', '0.8');

  const products = await all('SELECT p.slug, p.updatedAt, p.createdAt FROM products p JOIN categories c ON c.id = p.categoryId WHERE p.active = 1 AND c.active = 1 ORDER BY p.updatedAt DESC');
  for (const p of products) add(`/produk/${encodeURIComponent(p.slug)}`, p.updatedAt || p.createdAt, 'weekly', '0.7');

  const body = urls.map((u) => [
    '  <url>',
    `    <loc>${esc(u.loc)}</loc>`,
    u.lastmod ? `    <lastmod>${esc(u.lastmod)}</lastmod>` : '',
    `    <changefreq>${u.changefreq}</changefreq>`,
    `    <priority>${u.priority}</priority>`,
    '  </url>',
  ].filter(Boolean).join('\n')).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export async function buildRobots(req) {
  const settings = (await get('SELECT * FROM site_settings WHERE id = 1')) || {};
  const base = baseUrl(settings, req);
  const enabled = settings.seoIndex === undefined || settings.seoIndex === null ? true : !!Number(settings.seoIndex);
  if (!enabled) return 'User-agent: *\nDisallow: /\n';
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

function manifestIcon(settings) {
  const fav = str(settings.faviconUrl);
  if (!fav) return { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' };
  const ext = fav.split('?')[0].split('.').pop().toLowerCase();
  const type = ext === 'svg' ? 'image/svg+xml' : ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : (ext === 'jpg' || ext === 'jpeg') ? 'image/jpeg' : undefined;
  return { src: fav, sizes: 'any', ...(type ? { type } : {}), purpose: 'any' };
}

export async function buildManifest() {
  const settings = (await get('SELECT * FROM site_settings WHERE id = 1')) || {};
  const brand = str(settings.brandName, DEFAULT_BRAND);
  const words = brand.split(/\s+/).filter(Boolean);
  const shortName = brand.length <= 18 ? brand : (words.length > 1 ? words.slice(0, 2).join(' ') : brand.slice(0, 18).trimEnd());
  return {
    name: brand,
    short_name: shortName,
    description: truncate(settings.seoDescription || settings.tagline || DEFAULT_TAGLINE, 160),
    lang: 'id',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: str(settings.themeBackground, '#FAF8F4'),
    theme_color: str(settings.themePrimary, '#2F5D4E'),
    icons: [manifestIcon(settings)],
  };
}

// ===== Inject ke template HTML hasil build Vite =====
export function injectHtml(template, headHtml, noscript) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>/i, '')
    .replace(/<meta\s+name=["']theme-color["'][^>]*>/gi, '')
    .replace(/<link\s+rel=["']icon["'][^>]*>/gi, '')
    .replace(/<script\s+id=["']seo-jsonld["'][\s\S]*?<\/script>/i, '');
  html = html.replace('</head>', `  ${headHtml}\n  </head>`);
  if (noscript) {
    if (/<div id="root">\s*<\/div>/.test(html)) html = html.replace(/<div id="root">\s*<\/div>/, `<div id="root"></div>\n    ${noscript}`);
    else html = html.replace('</body>', `  ${noscript}\n  </body>`);
  }
  return html;
}

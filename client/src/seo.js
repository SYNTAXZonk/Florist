export const DEFAULT_BRAND = 'Bunga Harum Florist'
export const DEFAULT_TAGLINE = 'Rangkaian bunga segar untuk setiap momen.'
export const DEFAULT_KEYWORDS = 'toko bunga, florist, papan bunga, standing flower, buket bunga, bunga meja, kirim bunga'

export function plain(value) {
  return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

export function truncate(value, max = 160) {
  const text = plain(value)
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…`
}

export function siteBase(settings = {}) {
  const configured = String(settings.siteUrl || '').trim().replace(/\/+$/, '')
  if (/^https?:\/\//i.test(configured)) return configured
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}

export function absoluteUrl(base, value) {
  const v = String(value ?? '').trim()
  if (!v) return ''
  if (/^https?:\/\//i.test(v)) return v
  if (v.startsWith('/')) return `${base}${v}`
  return ''
}

function brandOf(settings) {
  return String(settings?.brandName || '').trim() || DEFAULT_BRAND
}

export function businessJsonLd(settings, base) {
  const brand = brandOf(settings)
  const socials = [settings.instagram, settings.facebook].map((v) => String(v || '').trim()).filter((v) => /^https?:\/\//i.test(v))
  const image = absoluteUrl(base, settings.logoUrl || settings.heroImageUrl || settings.seoOgImageUrl)
  const node = {
    '@type': 'Florist',
    '@id': `${base}/#business`,
    name: brand,
    url: `${base}/`,
    description: truncate(settings.seoDescription || settings.heroSubtitle || settings.tagline || DEFAULT_TAGLINE, 300),
    currenciesAccepted: 'IDR',
    paymentAccepted: 'Cash, Bank Transfer, QRIS',
  }
  if (image) node.image = image
  if (settings.logoUrl) node.logo = absoluteUrl(base, settings.logoUrl)
  const digits = String(settings.whatsapp || '').replace(/[^0-9]/g, '')
  if (digits) node.telephone = `+${digits}`
  if (settings.email) node.email = settings.email
  if (settings.address) node.address = { '@type': 'PostalAddress', streetAddress: settings.address, addressCountry: 'ID' }
  if (socials.length) node.sameAs = socials
  if (settings.openingHours) node.description += `. ${settings.openingHours}`
  return node
}

export function websiteJsonLd(settings, base) {
  return {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: brandOf(settings),
    url: `${base}/`,
    inLanguage: 'id-ID',
    publisher: { '@id': `${base}/#business` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${base}/katalog?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  }
}

export function breadcrumbJsonLd(base, items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${base}${item.path}`,
    })),
  }
}

export function productJsonLd(product, settings, base) {
  const brand = brandOf(settings)
  const url = `${base}/produk/${product.slug}`
  const hasDiscount = product.discountPrice && product.discountPrice < product.price
  const effective = hasDiscount ? product.discountPrice : product.price
  const imgs = (product.images || []).map((img) => absoluteUrl(base, img.url)).filter(Boolean)
  if (!imgs.length) {
    const fallback = absoluteUrl(base, settings.seoOgImageUrl || settings.heroImageUrl)
    if (fallback) imgs.push(fallback)
  }
  const node = {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    description: truncate(product.metaDescription || product.description || `${product.name} dari ${brand}, dirangkai dengan bunga segar dan siap kirim.`, 500),
    url,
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
  }
  if (product.category?.name) node.category = product.category.name
  if (imgs.length) node.image = imgs
  return node
}

function metaKey(attr, key) {
  return `${attr}:${key}`
}

function upsertMeta(attr, key, content) {
  const selector = `meta[${attr}="${key}"]`
  const existing = document.head.querySelector(selector)
  if (!content) {
    if (existing) existing.remove()
    return
  }
  if (existing) {
    existing.setAttribute('content', content)
    return
  }
  const el = document.createElement('meta')
  el.setAttribute(attr, key)
  el.setAttribute('content', content)
  document.head.appendChild(el)
}

// Terapkan seluruh metadata halaman ke <head> (SPA). Server juga menginjeksi meta
// yang sama ke HTML awal agar crawler & sosial media tetap melihatnya tanpa JS.
export function applyDocumentSeo({
  settings = {},
  title,
  description,
  keywords,
  path,
  image,
  type = 'website',
  noindex = false,
  jsonLd = [],
  extraMeta = [],
}) {
  if (typeof document === 'undefined') return
  const s = settings || {}
  const brand = brandOf(s)
  const base = siteBase(s)
  const siteIndexEnabled = s.seoIndex === undefined || s.seoIndex === null ? true : !!Number(s.seoIndex)
  const finalTitle = title || `${brand} — ${s.tagline || DEFAULT_TAGLINE}`
  const finalDescription = truncate(description || s.seoDescription || s.heroSubtitle || s.tagline || DEFAULT_TAGLINE, 160)
  const finalKeywords = keywords || s.seoKeywords || `${brand}, ${DEFAULT_KEYWORDS}`
  const canonicalPath = path ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  const canonical = `${base}${canonicalPath}`
  const canonicalUrl = canonical.startsWith('http') ? canonical : (typeof window !== 'undefined' ? `${window.location.origin}${canonicalPath}` : canonicalPath)
  const finalImage = absoluteUrl(base, image) || absoluteUrl(base, s.seoOgImageUrl) || absoluteUrl(base, s.heroImageUrl) || ''
  const robots = noindex || !siteIndexEnabled ? 'noindex,nofollow' : 'index,follow,max-image-preview:large'
  const twitter = String(s.seoTwitterHandle || '').trim()
  const themeColor = /^#[0-9a-fA-F]{6}$/.test(s.themePrimary || '')
    ? s.themePrimary
    : (document.head.querySelector('meta[name="theme-color"]')?.getAttribute('content') || '#2F5D4E')

  document.title = finalTitle
  document.documentElement.setAttribute('lang', 'id')

  const metas = {
    [metaKey('name', 'description')]: finalDescription,
    [metaKey('name', 'keywords')]: finalKeywords,
    [metaKey('name', 'robots')]: robots,
    [metaKey('name', 'application-name')]: brand,
    [metaKey('name', 'theme-color')]: themeColor,
    [metaKey('name', 'twitter:card')]: finalImage ? 'summary_large_image' : 'summary',
    [metaKey('name', 'twitter:title')]: finalTitle,
    [metaKey('name', 'twitter:description')]: finalDescription,
    [metaKey('name', 'twitter:image')]: finalImage,
    [metaKey('name', 'twitter:site')]: twitter,
    [metaKey('name', 'twitter:creator')]: twitter,
    [metaKey('name', 'google-site-verification')]: s.seoGoogleVerification || '',
    [metaKey('name', 'msvalidate.01')]: s.seoBingVerification || '',
    [metaKey('property', 'og:locale')]: 'id_ID',
    [metaKey('property', 'og:site_name')]: brand,
    [metaKey('property', 'og:type')]: type,
    [metaKey('property', 'og:title')]: finalTitle,
    [metaKey('property', 'og:description')]: finalDescription,
    [metaKey('property', 'og:url')]: canonicalUrl,
    [metaKey('property', 'og:image')]: finalImage,
    [metaKey('property', 'og:image:alt')]: finalTitle,
  }
  for (const [compound, content] of Object.entries(metas)) {
    const idx = compound.indexOf(':')
    const attr = compound.slice(0, idx)
    const key = compound.slice(idx + 1)
    upsertMeta(attr, key, content)
  }

  // Meta tambahan (mis. product:price:amount) + bersihkan yang tidak dipakai halaman baru.
  const extraKeys = new Set()
  for (const [attr, key, content] of extraMeta) {
    extraKeys.add(metaKey(attr, key))
    upsertMeta(attr, key, content ? String(content) : '')
  }
  for (const stale of document.head.querySelectorAll('meta[property^="product:"]')) {
    if (!extraKeys.has(metaKey('property', stale.getAttribute('property')))) stale.remove()
  }

  let link = document.head.querySelector('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', canonicalUrl)

  const nodes = (jsonLd || []).filter(Boolean)
  let script = document.querySelector('script#seo-jsonld')
  if (nodes.length) {
    if (!script) {
      script = document.createElement('script')
      script.id = 'seo-jsonld'
      script.type = 'application/ld+json'
      document.head.appendChild(script)
    }
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes })
  } else if (script) {
    script.remove()
  }
}

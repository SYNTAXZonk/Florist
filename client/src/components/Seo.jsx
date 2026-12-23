import { useEffect } from 'react'
import { applyDocumentSeo } from '../seo.js'

// Komponen deklaratif untuk mengatur <title>, meta, canonical, dan JSON-LD per halaman.
// Semua nilai berasal dari pengaturan admin + data halaman.
export default function Seo({
  settings,
  title,
  description,
  keywords,
  path,
  image,
  type = 'website',
  noindex = false,
  jsonLd,
  extraMeta,
}) {
  const s = settings || {}
  const settingsKey = [
    s.brandName, s.siteUrl, s.seoTitle, s.seoDescription, s.seoKeywords, s.seoOgImageUrl,
    s.heroImageUrl, s.logoUrl, s.seoTwitterHandle, s.seoGoogleVerification, s.seoBingVerification,
    s.seoIndex, s.themePrimary, s.whatsapp, s.email, s.address, s.openingHours, s.instagram, s.facebook,
    s.tagline, s.heroSubtitle, s.heroTitle,
  ].map((v) => String(v ?? '')).join('|')
  const jsonKey = JSON.stringify(jsonLd || [])
  const extraKey = JSON.stringify(extraMeta || [])

  useEffect(() => {
    applyDocumentSeo({
      settings: s,
      title,
      description,
      keywords,
      path,
      image,
      type,
      noindex,
      jsonLd: JSON.parse(jsonKey),
      extraMeta: JSON.parse(extraKey),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, keywords, path, image, type, noindex, settingsKey, jsonKey, extraKey])

  return null
}

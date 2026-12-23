// Palet warna yang bisa diatur admin. Semua nilai adalah hex 6 digit.
export const THEME_COLORS = [
  { key: 'themePrimary', cssVar: '--green', label: 'Warna utama', hint: 'Tombol, tautan, label, topbar', fallback: '#2F5D4E' },
  { key: 'themePrimaryDark', cssVar: '--green-dark', label: 'Warna utama gelap', hint: 'Hover tombol & aksen kuat', fallback: '#244A3E' },
  { key: 'themeAccent', cssVar: '--terracotta', label: 'Warna aksen', hint: 'Badge promo & detail hangat', fallback: '#C86B52' },
  { key: 'themeBackground', cssVar: '--paper', label: 'Latar halaman', hint: 'Warna dasar seluruh situs', fallback: '#FAF8F4' },
  { key: 'themeSurface', cssVar: '--white', label: 'Permukaan / kartu', hint: 'Kartu produk, form, dropdown', fallback: '#FFFFFF' },
  { key: 'themeInk', cssVar: '--ink', label: 'Teks utama', hint: 'Judul & paragraf', fallback: '#2C2C2A' },
  { key: 'themeMuted', cssVar: '--ink-muted', label: 'Teks sekunder', hint: 'Deskripsi & keterangan', fallback: '#6A6A64' },
  { key: 'themeWhatsApp', cssVar: '--wa', label: 'Tombol WhatsApp', hint: 'Tombol pesan & tombol mengambang', fallback: '#3D7A5A' },
]

export const DEFAULT_THEME = Object.fromEntries(THEME_COLORS.map((c) => [c.key, c.fallback]))

export function isHexColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim())
}

function hexToRgb(hex) {
  const v = hex.replace('#', '')
  return [0, 2, 4].map((i) => Number.parseInt(v.slice(i, i + 2), 16))
}

function channelLuminance(c) {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(hex) {
  if (!isHexColor(hex)) return 0
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

export function contrastRatio(foreground, background) {
  if (!isHexColor(foreground) || !isHexColor(background)) return 0
  const a = relativeLuminance(foreground)
  const b = relativeLuminance(background)
  const [hi, lo] = a > b ? [a, b] : [b, a]
  return (hi + 0.05) / (lo + 0.05)
}

// Pilih warna teks (putih / gelap) dengan kontras terbaik di atas warna latar tertentu.
export function readableOn(background) {
  if (!isHexColor(background)) return '#FFFFFF'
  const dark = '#1F1F1D'
  return contrastRatio('#FFFFFF', background) >= contrastRatio(dark, background) ? '#FFFFFF' : dark
}

export function contrastInfo(foreground, background) {
  const ratio = contrastRatio(foreground, background)
  if (ratio >= 7) return { ratio, grade: 'AAA', ok: true }
  if (ratio >= 4.5) return { ratio, grade: 'AA', ok: true }
  if (ratio >= 3) return { ratio, grade: 'AA besar', ok: false }
  return { ratio, grade: 'Kurang', ok: false }
}

export function resolvedTheme(settings = {}) {
  const out = {}
  for (const c of THEME_COLORS) {
    const v = String(settings?.[c.key] || '').trim()
    out[c.key] = isHexColor(v) ? v.toUpperCase() : c.fallback
  }
  return out
}

export function applyTheme(settings = {}) {
  if (typeof document === 'undefined') return
  const t = resolvedTheme(settings)
  const root = document.documentElement
  const set = (name, value) => root.style.setProperty(name, value)

  for (const c of THEME_COLORS) set(c.cssVar, t[c.key])

  const primary = t.themePrimary
  const accent = t.themeAccent
  const bg = t.themeBackground
  const surface = t.themeSurface
  const ink = t.themeInk
  const muted = t.themeMuted
  const wa = t.themeWhatsApp

  set('--on-primary', readableOn(primary))
  set('--on-accent', readableOn(accent))
  set('--on-wa', readableOn(wa))
  set('--green-pale', `color-mix(in srgb, ${primary} 12%, ${surface})`)
  set('--terracotta-pale', `color-mix(in srgb, ${accent} 12%, ${surface})`)
  set('--paper-warm', `color-mix(in srgb, ${bg} 88%, ${ink})`)
  set('--ink-soft', `color-mix(in srgb, ${muted} 65%, ${bg})`)
  set('--line', `color-mix(in srgb, ${ink} 10%, ${bg})`)
  set('--line-dark', `color-mix(in srgb, ${ink} 18%, ${bg})`)
  set('--header-bg', `color-mix(in srgb, ${bg} 94%, transparent)`)
  set('--wa-dark', `color-mix(in srgb, ${wa} 84%, #000)`)

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', primary)
  else {
    const m = document.createElement('meta')
    m.setAttribute('name', 'theme-color')
    m.setAttribute('content', primary)
    document.head.appendChild(m)
  }
}

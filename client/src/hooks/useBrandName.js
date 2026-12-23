import { useEffect, useState } from 'react'
import { get } from '../api.js'
import { DEFAULT_BRAND } from '../seo.js'

// Nama brand dinamis dari pengaturan situs (Pengaturan → Identitas & kontak → Nama brand).
// Di-cache di level modul supaya sidebar/login/form admin tidak fetch berulang.
// Ikut mendengarkan event 'florist:theme' yang dikirim panel Pengaturan setelah simpan,
// sehingga perubahan nama brand langsung tampil tanpa reload halaman.
let cached = null
let inflight = null
const listeners = new Set()

function setCached(value) {
  const next = String(value || '').trim() || DEFAULT_BRAND
  cached = next
  listeners.forEach((fn) => fn(next))
}

export function useBrandName() {
  const [brand, setBrand] = useState(() => cached || DEFAULT_BRAND)

  useEffect(() => {
    let active = true
    const onBrand = (b) => { if (active) setBrand(b) }
    listeners.add(onBrand)

    const onTheme = (e) => {
      const b = String(e.detail?.brandName || '').trim()
      if (b) setCached(b)
    }
    window.addEventListener('florist:theme', onTheme)

    if (!cached) {
      if (!inflight) {
        inflight = get('/api/settings')
          .then((s) => {
            const b = String(s?.brandName || '').trim() || DEFAULT_BRAND
            setCached(b)
            return b
          })
          .catch(() => DEFAULT_BRAND)
          .finally(() => { inflight = null })
      }
      inflight.then((b) => { if (active) setBrand(b) })
    }

    return () => {
      active = false
      listeners.delete(onBrand)
      window.removeEventListener('florist:theme', onTheme)
    }
  }, [])

  return brand
}

import { useEffect } from 'react'

const REVEALED = 'is-revealed'

// Scroll-reveal global: mengamati semua elemen [data-reveal] yang muncul di DOM
// (termasuk hasil render async / pindah halaman) lalu menandainya is-revealed.
// Menghormati prefers-reduced-motion: semua langsung tampil tanpa animasi.
export function useReveal() {
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const findAll = () => Array.from(document.querySelectorAll('[data-reveal]'))

    if (reduce || typeof IntersectionObserver === 'undefined') {
      findAll().forEach((el) => el.classList.add(REVEALED))
      return undefined
    }

    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add(REVEALED)
          io.unobserve(entry.target)
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' })

    const observe = (el) => {
      if (!el.classList.contains(REVEALED)) io.observe(el)
    }
    const scan = (node) => {
      if (!node || node.nodeType !== 1) return
      if (node.matches?.('[data-reveal]')) observe(node)
      node.querySelectorAll?.('[data-reveal]').forEach(observe)
    }

    findAll().forEach(observe)

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) scan(node)
      }
    })
    mo.observe(document.body, { childList: true, subtree: true })

    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])
}

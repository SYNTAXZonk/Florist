import { useEffect, useRef, useState } from 'react'

// Angka menghitung naik dengan easing. Menghormati prefers-reduced-motion.
export default function AnimatedNumber({ value, duration = 900 }) {
  const [display, setDisplay] = useState(typeof value === 'number' ? 0 : (value ?? '-'))
  const fromRef = useRef(0)

  useEffect(() => {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      setDisplay(value ?? '-')
      return undefined
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      fromRef.current = value
      setDisplay(value)
      return undefined
    }

    const from = fromRef.current
    const delta = value - from
    if (delta === 0) {
      setDisplay(value)
      return undefined
    }

    let raf = 0
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(from + delta * eased))
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        fromRef.current = value
        setDisplay(value)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return <>{display}</>
}

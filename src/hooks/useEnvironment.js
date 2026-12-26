import { useEffect, useState } from 'react'

// 'high' = desktop-grade, 'mid' = reduced effects, 'low' = 2D-only fallback
export function useQualityTier() {
  const [tier, setTier] = useState(() => computeTier())

  function computeTier() {
    if (typeof window === 'undefined') return 'mid'
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return 'low'

    const cores = navigator.hardwareConcurrency || 4
    const mem = navigator.deviceMemory || navigator.deviceMemory === 0 ? navigator.deviceMemory : undefined
    const mobile = window.matchMedia('(max-width: 768px)').matches || 'ontouchstart' in window

    // WebGL support check
    try {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      if (!gl) return 'low'
    } catch {
      return 'low'
    }

    if (mobile && (cores <= 4)) return 'low'
    if (mobile || cores <= 6) return 'mid'
    return 'high'
  }

  useEffect(() => {
    const onResize = () => setTier(computeTier())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return tier
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (e) => setReduced(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return reduced
}

export function useIsMobile() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  useEffect(() => {
    const handler = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return mobile
}

export function useWebGLAvailable() {
  const [ok] = useState(() => {
    try {
      const canvas = document.createElement('canvas')
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')))
    } catch {
      return false
    }
  })
  return ok
}

// Returns true while the referenced element is on screen
export function useOnScreen(ref, margin = '100px') {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: margin,
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, margin])
  return visible
}

// True when the tab is hidden
export function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  useEffect(() => {
    const handler = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }, [])
  return visible
}

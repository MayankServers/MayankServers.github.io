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

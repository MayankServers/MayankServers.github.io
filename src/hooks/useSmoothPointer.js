import { useEffect, useRef } from 'react'

// Writes smoothed pointer into a shared ref. No re-renders — consumers read
// the ref inside their own animation loops.
export function useSmoothPointerRef(enabled = true) {
  const pointer = useRef({ x: 0, y: 0 })
  const target = useRef({ x: 0, y: 0 })

  useEffect(() => {
    if (!enabled) return undefined
    const onMove = (e) => {
      target.current.x = (e.clientX / window.innerWidth) * 2 - 1
      target.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    let raf
    const tick = () => {
      pointer.current.x += (target.current.x - pointer.current.x) * 0.06
      pointer.current.y += (target.current.y - pointer.current.y) * 0.06
      raf = requestAnimationFrame(tick)
    }
    window.addEventListener('mousemove', onMove)
    raf = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [enabled])

  return pointer
}

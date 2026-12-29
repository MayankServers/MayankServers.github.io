import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/useEnvironment.js'

export default function CustomCursor() {
  const dotRef = useRef(null)
  const ringRef = useRef(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    if (reduced || window.matchMedia('(hover: none)').matches) return undefined
    const pos = { x: -100, y: -100 }
    const ring = { x: -100, y: -100 }
    let raf

    const onMove = (e) => {
      pos.x = e.clientX
      pos.y = e.clientY
      if (dotRef.current) {
        dotRef.current.style.left = `${pos.x}px`
        dotRef.current.style.top = `${pos.y}px`
      }
      const interactive = e.target.closest('a, button, input, textarea')
      if (ringRef.current) {
        ringRef.current.style.width = interactive ? '50px' : '34px'
        ringRef.current.style.height = interactive ? '50px' : '34px'
        ringRef.current.style.borderColor = interactive
          ? 'rgba(103,213,255,0.85)'
          : 'rgba(255,122,89,0.55)'
      }
    }

    const tick = () => {
      ring.x += (pos.x - ring.x) * 0.16
      ring.y += (pos.y - ring.y) * 0.16
      if (ringRef.current) {
        ringRef.current.style.left = `${ring.x}px`
        ringRef.current.style.top = `${ring.y}px`
      }
      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove)
    raf = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [reduced])

  if (reduced) return null
  return (
    <>
      <div ref={dotRef} className="cursor-dot hidden md:block" aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring hidden md:block" aria-hidden="true" />
    </>
  )
}

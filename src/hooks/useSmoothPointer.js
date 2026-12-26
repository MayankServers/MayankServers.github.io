import { useEffect, useRef, useState } from 'react'

// Normalized pointer position (-1..1), smoothed via rAF lerp
export function useSmoothPointer(enabled = true) {
  const target = useRef({ x: 0, y: 0 })
  const [pointer, setPointer] = useState({ x: 0, y: 0 })
  const current = useRef({ x: 0, y: 0 })
  const raf = useRef(0)

  useEffect(() => {
    if (!enabled) return undefined
    const onMove = (e) => {
      target.current.x = (e.clientX / window.innerWidth) * 2 - 1
      target.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    const tick = () => {
      current.current.x += (target.current.x - current.current.x) * 0.06
      current.current.y += (target.current.y - current.current.y) * 0.06
      setPointer({ x: current.current.x, y: current.current.y })
      raf.current = requestAnimationFrame(tick)
    }
    window.addEventListener('mousemove', onMove)
    raf.current = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf.current)
    }
  }, [enabled])

  return pointer
}

import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/useEnvironment.js'

// Subtle edge droplets sliding down the camera lens only during Heavy Storm mode.
export default function LensRaindrops({ weather }) {
  const canvasRef = useRef(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    if (weather !== 'storm' || reduced) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let raf

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const drops = Array.from({ length: 24 }, () => {
      const side = Math.random() > 0.5 ? 1 : -1
      const x = side < 0 ? Math.random() * 0.22 : 0.78 + Math.random() * 0.22
      return {
        x,
        y: Math.random(),
        r: 2 + Math.random() * 4.5,
        vy: 0.0008 + Math.random() * 0.0024,
        alpha: 0.16 + Math.random() * 0.28,
        streak: 14 + Math.random() * 34,
      }
    })

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drops.forEach((d) => {
        const px = d.x * canvas.width
        const py = d.y * canvas.height
        // Soft tail trail
        const grad = ctx.createLinearGradient(px, py - d.streak, px, py)
        grad.addColorStop(0, 'rgba(180,210,245,0)')
        grad.addColorStop(1, `rgba(205,228,255,${d.alpha * 0.45})`)
        ctx.strokeStyle = grad
        ctx.lineWidth = d.r * 0.65
        ctx.beginPath()
        ctx.moveTo(px, py - d.streak)
        ctx.lineTo(px, py)
        ctx.stroke()

        // Glossy droplet bead
        ctx.fillStyle = `rgba(225,240,255,${d.alpha})`
        ctx.beginPath()
        ctx.ellipse(px, py, d.r * 0.85, d.r * 1.15, 0, 0, Math.PI * 2)
        ctx.fill()

        d.y += d.vy
        if (d.y > 1.06) {
          d.y = -0.05
          const side = Math.random() > 0.5 ? 1 : -1
          d.x = side < 0 ? Math.random() * 0.22 : 0.78 + Math.random() * 0.22
        }
      })
      raf = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [weather, reduced])

  if (weather !== 'storm' || reduced) return null
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
      aria-hidden="true"
    />
  )
}

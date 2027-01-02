import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/useEnvironment.js'
import { resolveAtmosphere } from '../utils/istTime.js'

// Weather-synchronized subtle camera-lens rain droplets, wind streaks & edge splashes.
// Low quality & reduced-motion keep the viewport completely clear.
export default function LensRaindrops({ weather = 'dusk', quality = 'medium' }) {
  const canvasRef = useRef(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    if (reduced || quality === 'low') return undefined
    const atmo = resolveAtmosphere(weather)
    const rainLevel = atmo?.rainLevel ?? 0
    if (weather === 'dusk' || rainLevel < 0.14) return undefined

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

    const isStorm = weather === 'storm' || rainLevel >= 0.85
    const dropCount = isStorm ? 26 : 12
    const windX = isStorm ? 0.00055 : 0.00014

    const drops = Array.from({ length: dropCount }, () => {
      const side = Math.random() > 0.5 ? 1 : -1
      const x = side < 0 ? Math.random() * 0.22 : 0.78 + Math.random() * 0.22
      return {
        x,
        y: Math.random(),
        r: isStorm ? 2.0 + Math.random() * 4.2 : 1.5 + Math.random() * 2.6,
        vy: (isStorm ? 0.0012 : 0.0005) + Math.random() * (isStorm ? 0.0028 : 0.0012),
        vx: windX * (0.6 + Math.random() * 0.8),
        alpha: (isStorm ? 0.16 : 0.10) + Math.random() * (isStorm ? 0.24 : 0.14),
        streak: (isStorm ? 18 : 8) + Math.random() * (isStorm ? 36 : 16),
      }
    })

    const splashes = Array.from({ length: isStorm ? 5 : 2 }, () => ({
      x: Math.random() > 0.5 ? Math.random() * 0.18 : 0.82 + Math.random() * 0.18,
      y: 0.1 + Math.random() * 0.8,
      t: Math.random() * 3.0,
      speed: 0.7 + Math.random() * 0.6,
    }))

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drops.forEach((d) => {
        const px = d.x * canvas.width
        const py = d.y * canvas.height
        const tailX = px - d.vx * canvas.width * 18

        // Soft wind-driven tail trail
        const grad = ctx.createLinearGradient(tailX, py - d.streak, px, py)
        grad.addColorStop(0, 'rgba(180,215,250,0)')
        grad.addColorStop(1, `rgba(205,232,255,${d.alpha * 0.45})`)
        ctx.strokeStyle = grad
        ctx.lineWidth = d.r * 0.62
        ctx.beginPath()
        ctx.moveTo(tailX, py - d.streak)
        ctx.lineTo(px, py)
        ctx.stroke()

        // Glossy lens bead with tiny cyan/white specular glint
        ctx.fillStyle = `rgba(218,240,255,${d.alpha})`
        ctx.beginPath()
        ctx.ellipse(px, py, d.r * 0.82, d.r * 1.15, 0, 0, Math.PI * 2)
        ctx.fill()

        d.y += d.vy
        d.x += d.vx
        if (d.y > 1.06 || d.x < -0.05 || d.x > 1.05) {
          d.y = -0.05
          const side = Math.random() > 0.5 ? 1 : -1
          d.x = side < 0 ? Math.random() * 0.22 : 0.78 + Math.random() * 0.22
        }
      })

      // Subtle foreground splash rings near screen edges only during storm/heavy drizzle
      splashes.forEach((s) => {
        s.t += 0.016 * s.speed
        if (s.t > 1.6) {
          s.t = 0
          s.x = Math.random() > 0.5 ? Math.random() * 0.18 : 0.82 + Math.random() * 0.18
          s.y = 0.12 + Math.random() * 0.76
        }
        if (s.t < 0.75) {
          const p = s.t / 0.75
          ctx.strokeStyle = `rgba(195,230,255,${(1 - p) * (isStorm ? 0.22 : 0.10)})`
          ctx.lineWidth = 1.1
          ctx.beginPath()
          ctx.arc(s.x * canvas.width, s.y * canvas.height, 4 + p * 22, 0, Math.PI * 2)
          ctx.stroke()
        }
      })

      raf = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [weather, quality, reduced])

  if (reduced || quality === 'low' || weather === 'dusk') return null
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
      aria-hidden="true"
    />
  )
}

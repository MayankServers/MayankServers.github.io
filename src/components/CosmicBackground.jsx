import { useEffect, useRef } from 'react'
import { useQualityTier, usePageVisible } from '../hooks/useEnvironment.js'

// One shared rAF canvas: layered starfield with occasional shooting stars.
//密度, drift speed and shooting-star rate scale with the device tier.
export default function CosmicBackground() {
  const canvasRef = useRef(null)
  const tier = useQualityTier()
  const visible = usePageVisible()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || tier === 'low') return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const dprCap = tier === 'high' ? 1.5 : 1
    let raf = 0
    let running = true
    let w = 0
    let h = 0
    let stars = []
    let meteors = []
    let last = performance.now()
    let meteorTimer = 3

    const DPR = Math.min(window.devicePixelRatio || 1, dprCap)

    const seed = () => {
      const count = tier === 'high' ? 180 : tier === 'mid' ? 110 : 0
      stars = Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        // slight layered depth: far stars are smaller and slower
        z: Math.random(),
        r: 0.4 + Math.random() * 1.1,
        tw: Math.random() * Math.PI * 2,
        twSpeed: 0.4 + Math.random() * 1.2,
      }))
    }

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * DPR
      canvas.height = h * DPR
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
    }

    const spawnMeteor = () => {
      const fromLeft = Math.random() > 0.5
      meteors.push({
        x: fromLeft ? -0.05 : 1.05,
        y: Math.random() * 0.35,
        vx: (fromLeft ? 1 : -1) * (0.35 + Math.random() * 0.25),
        vy: 0.12 + Math.random() * 0.1,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.8,
      })
    }

    const frame = (now) => {
      if (!running) return
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      ctx.clearRect(0, 0, w, h)

      // stars: gentle drift + twinkle, parallax by depth
      for (const s of stars) {
        s.tw += s.twSpeed * dt
        s.y += dt * 0.004 * (0.3 + s.z)
        if (s.y > 1.01) s.y = -0.01
        const alpha = 0.25 + (Math.sin(s.tw) * 0.5 + 0.5) * 0.55
        ctx.beginPath()
        ctx.arc(s.x * w, s.y * h, s.r * (0.6 + s.z * 0.7), 0, Math.PI * 2)
        ctx.fillStyle =
          s.z > 0.82
            ? `rgba(178,120,255,${alpha})`
            : s.z > 0.6
              ? `rgba(140,190,255,${alpha})`
              : `rgba(235,235,255,${alpha * 0.85})`
        ctx.fill()
      }

      // shooting stars
      meteorTimer -= dt
      if (meteorTimer <= 0) {
        spawnMeteor()
        meteorTimer = 6 + Math.random() * 9
      }
      meteors = meteors.filter((m) => m.life < m.maxLife)
      for (const m of meteors) {
        m.life += dt
        m.x += m.vx * dt
        m.y += m.vy * dt
        const fade = Math.sin((m.life / m.maxLife) * Math.PI)
        const x = m.x * w
        const y = m.y * h
        const tail = 90 * fade
        const grad = ctx.createLinearGradient(x, y, x - m.vx * tail, y - m.vy * tail)
        grad.addColorStop(0, `rgba(220,200,255,${0.85 * fade})`)
        grad.addColorStop(1, 'rgba(140,120,255,0)')
        ctx.strokeStyle = grad
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - m.vx * tail, y - m.vy * tail)
        ctx.stroke()
      }

      raf = requestAnimationFrame(frame)
    }

    const onVisibility = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(raf)
      } else {
        running = true
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    resize()
    seed()
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [tier, visible])

  // 'low' tier and reduced motion: static CSS-only sky, zero runtime cost
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-[#050509]" aria-hidden="true">
      {/* Nebula layers */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 55% 40% at 75% 12%, rgba(139,61,255,0.13), transparent 65%)',
            'radial-gradient(ellipse 45% 35% at 15% 30%, rgba(36,168,255,0.09), transparent 60%)',
            'radial-gradient(ellipse 60% 45% at 50% 95%, rgba(90,46,224,0.10), transparent 65%)',
          ].join(', '),
        }}
      />
      {/* Static faint star specks for the low tier (pure CSS) */}
      {tier === 'low' && (
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              'radial-gradient(1px 1px at 12% 22%, rgba(255,255,255,0.7) 50%, transparent 51%), radial-gradient(1px 1px at 34% 68%, rgba(255,255,255,0.5) 50%, transparent 51%), radial-gradient(1.5px 1.5px at 58% 14%, rgba(190,160,255,0.7) 50%, transparent 51%), radial-gradient(1px 1px at 76% 44%, rgba(255,255,255,0.55) 50%, transparent 51%), radial-gradient(1px 1px at 88% 76%, rgba(160,200,255,0.6) 50%, transparent 51%), radial-gradient(1.5px 1.5px at 22% 86%, rgba(255,255,255,0.5) 50%, transparent 51%), radial-gradient(1px 1px at 46% 38%, rgba(255,255,255,0.45) 50%, transparent 51%), radial-gradient(1px 1px at 66% 60%, rgba(200,170,255,0.55) 50%, transparent 51%), radial-gradient(1.5px 1.5px at 92% 20%, rgba(255,255,255,0.6) 50%, transparent 51%), radial-gradient(1px 1px at 6% 54%, rgba(255,255,255,0.5) 50%, transparent 51%)',
          }}
        />
      )}
      <canvas ref={canvasRef} className="absolute inset-0" style={{ display: tier === 'low' ? 'none' : 'block' }} />
    </div>
  )
}

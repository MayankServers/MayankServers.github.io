import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

function createSoftGlowTexture(inner = 'rgba(255,255,255,0.45)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, inner)
  g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.20)'))
  g.addColorStop(1, outer)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

function createSplashRingTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 10, 32, 32, 30)
  g.addColorStop(0.0, 'rgba(180,210,255,0)')
  g.addColorStop(0.55, 'rgba(180,210,255,0.55)')
  g.addColorStop(0.75, 'rgba(255,215,175,0.35)')
  g.addColorStop(1.0, 'rgba(180,210,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

// Compute exact world-space outlet position for an AcUnit fan rotated around Y
function acFanOutlet(x, z, rotY) {
  const lx = -0.2
  const lz = 0.44
  return {
    x: x + lx * Math.cos(rotY) + lz * Math.sin(rotY),
    y: 0.62,
    z: z - lx * Math.sin(rotY) + lz * Math.cos(rotY),
  }
}

export default function WeatherEffects({ quality = 'high', weather, scrollVelRef }) {
  const isHigh = quality === 'high'
  const isLow = quality === 'low'
  const rainCount = isHigh ? 760 : isLow ? 140 : 340
  const splashCount = isHigh ? 44 : isLow ? 10 : 22
  const rainRef = useRef()
  const splashRef = useRef()
  const steamGroupRef = useRef()
  const motesRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const steamTex = useMemo(
    () => createSoftGlowTexture('rgba(205, 145, 225, 0.26)', 'rgba(138, 92, 198, 0)'),
    []
  )
  const moteWarmTex = useMemo(
    () => createSoftGlowTexture('rgba(255, 102, 212, 0.62)', 'rgba(255, 118, 46, 0)'),
    []
  )
  const moteCoolTex = useMemo(
    () => createSoftGlowTexture('rgba(0, 229, 255, 0.58)', 'rgba(22, 119, 255, 0)'),
    []
  )
  const splashTex = useMemo(() => createSplashRingTexture(), [])

  useEffect(() => {
    return () => {
      steamTex.dispose()
      moteWarmTex.dispose()
      moteCoolTex.dispose()
      splashTex.dispose()
    }
  }, [steamTex, moteWarmTex, moteCoolTex, splashTex])

  const rainDrops = useMemo(
    () =>
      Array.from({ length: rainCount }, () => ({
        x: (Math.random() - 0.5) * 32,
        y: Math.random() * 18,
        z: 5.5 - Math.random() * 26,
        speed: 13.5 + Math.random() * 10.5,
        len: 0.38 + Math.random() * 0.48,
      })),
    [rainCount]
  )

  // Ground-contact droplet splash crowns scattered across the wet rooftop deck
  const splashes = useMemo(
    () =>
      Array.from({ length: splashCount }, () => ({
        x: -8.2 + Math.random() * 18.2,
        z: -9.8 + Math.random() * 10.8,
        phase: Math.random() * 10,
        speed: 1.45 + Math.random() * 1.15,
        maxScale: 0.16 + Math.random() * 0.18,
      })),
    [splashCount]
  )

  const motes = useMemo(
    () =>
      Array.from({ length: isHigh ? 24 : 12 }, (_, i) => ({
        x: (Math.random() - 0.5) * 28,
        y: 0.7 + Math.random() * 8.5,
        z: -3.5 - Math.random() * 18,
        speed: 0.15 + Math.random() * 0.24,
        phase: Math.random() * Math.PI * 2,
        size: 0.14 + Math.random() * 0.22,
        cool: i % 3 === 0,
      })),
    [isHigh]
  )

  // Steam plumes anchored directly to ACTUAL upgraded ventilation outlets (stack cowl, AC fans, water tank vent)
  const steamPuffs = useMemo(() => {
    const f1 = acFanOutlet(-5.2, -2.5, 0.15)
    const f2 = acFanOutlet(-3.6, -2.8, 0.05)
    const f3 = acFanOutlet(4.6, -3.1, -0.25)
    const f4 = acFanOutlet(5.6, -8.8, -0.05)

    const emitters = [
      { x: -4.5, y: 1.32, z: -8.8, count: isHigh ? 5 : 3, scale: 1.08, rise: 2.8, driftX: 0.15 }, // mushroom vent cowl
      { x: f1.x, y: f1.y, z: f1.z, count: isHigh ? 3 : 2, scale: 0.58, rise: 1.65, driftX: 0.06 }, // front-left AC fan
      { x: f2.x, y: f2.y, z: f2.z, count: isHigh ? 3 : 2, scale: 0.56, rise: 1.55, driftX: 0.04 }, // mid-left AC fan
      { x: f3.x, y: f3.y, z: f3.z, count: isHigh ? 3 : 2, scale: 0.64, rise: 1.75, driftX: -0.08 }, // foreground-right AC fan
      { x: f4.x, y: f4.y, z: f4.z, count: 2, scale: 0.60, rise: 1.70, driftX: -0.02 },              // rear-right AC fan
      { x: 10.4, y: 6.52, z: -8.4, count: 2, scale: 0.50, rise: 1.4, driftX: 0.10 },               // tank vent cap wisp
    ]
    const list = []
    emitters.forEach((em, ei) => {
      for (let i = 0; i < em.count; i += 1) {
        list.push({
          baseX: em.x + (Math.random() - 0.5) * 0.10,
          baseY: em.y,
          baseZ: em.z + (Math.random() - 0.5) * 0.10,
          offset: i / em.count + ei * 0.19,
          drift: em.driftX + (Math.random() - 0.5) * 0.25,
          rise: em.rise,
          speed: 0.15 + Math.random() * 0.07,
          size: em.scale,
        })
      }
    })
    return list
  }, [isHigh])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const scrollBoost = Math.min(Math.abs(scrollVelRef?.current || 0) * 0.06, 0.9)

    // Subtle rain streaks present in Dusk (0.18), moderate in Drizzle (0.58), heavy in Storm (1.0)
    if (rainRef.current && rainCount > 0) {
      const visibleFrac = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.58 : 0.18
      const windTilt = weather === 'storm' ? -0.25 : weather === 'drizzle' ? -0.09 : -0.035
      const speedMult = (weather === 'storm' ? 1.45 : weather === 'drizzle' ? 0.92 : 0.70) + scrollBoost * 0.45

      for (let i = 0; i < rainCount; i += 1) {
        const d = rainDrops[i]
        if (i > rainCount * visibleFrac) {
          dummy.scale.setScalar(0)
        } else {
          d.y -= d.speed * speedMult * dt
          d.x += windTilt * d.speed * speedMult * dt * 0.72
          if (d.y < 0.0) {
            d.y = 17.5
            d.x = (Math.random() - 0.5) * 32
          }
          dummy.position.set(d.x, d.y, d.z)
          dummy.rotation.set(0, 0, -windTilt)
          dummy.scale.set(0.013, d.len * (1 + scrollBoost * 0.85), 0.013)
        }
        dummy.updateMatrix()
        rainRef.current.setMatrixAt(i, dummy.matrix)
      }
      rainRef.current.instanceMatrix.needsUpdate = true
    }

    // Water droplet splash crowns striking the wet rooftop deck
    if (splashRef.current && splashCount > 0) {
      const activeFrac = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.68 : 0.28
      for (let i = 0; i < splashCount; i += 1) {
        const sp = splashes[i]
        if (i > splashCount * activeFrac) {
          dummy.scale.setScalar(0)
        } else {
          const p = (t * sp.speed + sp.phase) % 1
          const s = (0.25 + p * 1.15) * sp.maxScale
          dummy.position.set(sp.x, 0.022, sp.z)
          dummy.rotation.set(-Math.PI / 2, 0, 0)
          dummy.scale.set(s, s, 1)
        }
        dummy.updateMatrix()
        splashRef.current.setMatrixAt(i, dummy.matrix)
      }
      splashRef.current.instanceMatrix.needsUpdate = true
    }

    // Soft steam plumes billowing smoothly from real vent cowl, AC fans & tank vent
    if (steamGroupRef.current) {
      steamGroupRef.current.children.forEach((sprite, idx) => {
        const p = steamPuffs[idx]
        const cycle = (t * p.speed + p.offset) % 1
        const windDrift = weather === 'storm' ? 1.55 : weather === 'drizzle' ? 0.82 : 0.44
        sprite.position.set(
          p.baseX + Math.sin(t * 0.72 + idx * 1.1) * 0.20 + cycle * windDrift + p.drift * cycle,
          p.baseY + cycle * p.rise,
          p.baseZ + Math.cos(t * 0.58 + idx) * 0.14
        )
        const s = (0.52 + cycle * 2.1) * p.size
        sprite.scale.set(s, s, 1)
        sprite.material.opacity = Math.sin(cycle * Math.PI) * (weather === 'storm' ? 0.16 : 0.24)
      })
    }

    // Subtle twilight atmospheric motes catching warm amber & cool cyan bounce
    if (motesRef.current) {
      const show = weather === 'storm' ? 0.06 : weather === 'drizzle' ? 0.18 : 0.28
      motesRef.current.children.forEach((sp, i) => {
        const m = motes[i]
        m.y += m.speed * dt
        if (m.y > 10.5) m.y = 0.7
        sp.position.set(m.x + Math.sin(t * 0.55 + m.phase) * 0.35, m.y, m.z)
        sp.scale.setScalar(m.size * 0.65)
        sp.material.opacity = show * (0.35 + 0.65 * Math.sin(t * 1.45 + m.phase))
      })
    }
  })

  return (
    <group>
      {/* Subtle rainfall streaks */}
      <instancedMesh ref={rainRef} args={[null, null, rainCount]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#9fc4f2"
          transparent
          opacity={weather === 'storm' ? 0.34 : weather === 'drizzle' ? 0.22 : 0.13}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Water droplet splash impacts across the wet rooftop surface */}
      <instancedMesh ref={splashRef} args={[null, null, splashCount]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={splashTex}
          transparent
          opacity={weather === 'storm' ? 0.48 : weather === 'drizzle' ? 0.34 : 0.20}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Steam rising directly from ventilation outlets */}
      <group ref={steamGroupRef}>
        {steamPuffs.map((_, idx) => (
          <sprite key={idx}>
            <spriteMaterial map={steamTex} transparent depthWrite={false} opacity={0.2} />
          </sprite>
        ))}
      </group>

      {/* Restrained floating atmospheric dust/mist motes */}
      <group ref={motesRef}>
        {motes.map((m, i) => (
          <sprite key={i}>
            <spriteMaterial
              map={m.cool ? moteCoolTex : moteWarmTex}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              opacity={0.5}
            />
          </sprite>
        ))}
      </group>
    </group>
  )
}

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
  g.addColorStop(0.5, inner.replace(/[\d.]+\)$/, '0.18)'))
  g.addColorStop(1, outer)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

export default function WeatherEffects({ quality = 'high', weather, scrollVelRef }) {
  const rainCount = quality === 'high' ? 880 : 360
  const rainRef = useRef()
  const steamGroupRef = useRef()
  const motesRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const steamTex = useMemo(
    () => createSoftGlowTexture('rgba(195, 212, 236, 0.22)', 'rgba(195, 212, 236, 0)'),
    []
  )
  const moteTex = useMemo(
    () => createSoftGlowTexture('rgba(255, 209, 128, 0.62)', 'rgba(255, 122, 89, 0)'),
    []
  )

  useEffect(() => {
    return () => {
      steamTex.dispose()
      moteTex.dispose()
    }
  }, [steamTex, moteTex])

  const rainDrops = useMemo(
    () =>
      Array.from({ length: rainCount }, () => ({
        x: (Math.random() - 0.5) * 30,
        y: Math.random() * 18,
        z: 5 - Math.random() * 26,
        speed: 13 + Math.random() * 11,
        len: 0.42 + Math.random() * 0.52,
      })),
    [rainCount]
  )

  const motes = useMemo(
    () =>
      Array.from({ length: quality === 'high' ? 30 : 14 }, () => ({
        x: (Math.random() - 0.5) * 32,
        y: 0.6 + Math.random() * 10,
        z: -4 - Math.random() * 20,
        speed: 0.18 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
        size: 0.18 + Math.random() * 0.28,
      })),
    [quality]
  )

  const steamPuffs = useMemo(() => {
    const emitters = [
      { x: -4.5, y: 1.12, z: -8.8, count: 4, scale: 1.15 }, // exhaust stack
      { x: -5.2, y: 1.05, z: -2.5, count: 3, scale: 0.72 }, // front-left HVAC
      { x: -3.6, y: 1.05, z: -2.8, count: 3, scale: 0.68 }, // mid-left HVAC
      { x: 4.6, y: 1.05, z: -3.1, count: 4, scale: 0.78 },  // foreground-right HVAC near vending
      { x: 5.6, y: 1.05, z: -8.8, count: 3, scale: 0.74 },  // rear-right HVAC
    ]
    const list = []
    emitters.forEach((em, ei) => {
      for (let i = 0; i < em.count; i += 1) {
        list.push({
          baseX: em.x + (Math.random() - 0.5) * 0.25,
          baseY: em.y,
          baseZ: em.z + (Math.random() - 0.5) * 0.18,
          offset: i / em.count + ei * 0.17,
          drift: (Math.random() - 0.5) * 0.45,
          speed: 0.14 + Math.random() * 0.08,
          size: em.scale,
        })
      }
    })
    return list
  }, [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const scrollBoost = Math.min(Math.abs(scrollVelRef?.current || 0) * 0.06, 0.9)

    // Subtle rain streaks present in Dusk (0.24), heavier in Drizzle (0.62) & Storm (1.0)
    if (rainRef.current && rainCount > 0) {
      const visibleFrac = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.62 : 0.24
      const windTilt = weather === 'storm' ? -0.26 : weather === 'drizzle' ? -0.08 : -0.03
      const speedMult = (weather === 'storm' ? 1.48 : weather === 'drizzle' ? 0.95 : 0.72) + scrollBoost * 0.45

      for (let i = 0; i < rainCount; i += 1) {
        const d = rainDrops[i]
        if (i > rainCount * visibleFrac) {
          dummy.scale.setScalar(0)
        } else {
          d.y -= d.speed * speedMult * dt
          d.x += windTilt * d.speed * speedMult * dt * 0.7
          if (d.y < -0.5) {
            d.y = 17.5
            d.x = (Math.random() - 0.5) * 30
          }
          dummy.position.set(d.x, d.y, d.z)
          dummy.rotation.set(0, 0, -windTilt)
          dummy.scale.set(0.015, d.len * (1 + scrollBoost * 0.9), 0.015)
        }
        dummy.updateMatrix()
        rainRef.current.setMatrixAt(i, dummy.matrix)
      }
      rainRef.current.instanceMatrix.needsUpdate = true
    }

    if (steamGroupRef.current) {
      steamGroupRef.current.children.forEach((sprite, idx) => {
        const p = steamPuffs[idx]
        const cycle = (t * p.speed + p.offset) % 1
        const windDrift = weather === 'storm' ? 1.65 : weather === 'drizzle' ? 0.85 : 0.48
        sprite.position.set(
          p.baseX + Math.sin(t * 0.68 + idx * 1.1) * 0.28 + cycle * windDrift + p.drift,
          p.baseY + cycle * (2.2 + p.size * 0.9),
          p.baseZ + Math.cos(t * 0.55 + idx) * 0.16
        )
        const s = (0.75 + cycle * 2.2) * p.size
        sprite.scale.set(s, s, 1)
        sprite.material.opacity = Math.sin(cycle * Math.PI) * (weather === 'storm' ? 0.19 : 0.28)
      })
    }

    if (motesRef.current) {
      const show = weather === 'storm' ? 0.14 : weather === 'drizzle' ? 0.48 : 0.85
      motesRef.current.children.forEach((sp, i) => {
        const m = motes[i]
        m.y += m.speed * dt
        if (m.y > 11.5) m.y = 0.6
        sp.position.set(m.x + Math.sin(t * 0.6 + m.phase) * 0.4, m.y, m.z)
        sp.scale.setScalar(m.size)
        sp.material.opacity = show * (0.4 + 0.6 * Math.sin(t * 1.6 + m.phase))
      })
    }
  })

  return (
    <group>
      <instancedMesh ref={rainRef} args={[null, null, rainCount]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#a8caf2"
          transparent
          opacity={weather === 'storm' ? 0.36 : weather === 'drizzle' ? 0.24 : 0.15}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      <group ref={steamGroupRef}>
        {steamPuffs.map((_, idx) => (
          <sprite key={idx}>
            <spriteMaterial map={steamTex} transparent depthWrite={false} opacity={0.22} />
          </sprite>
        ))}
      </group>

      <group ref={motesRef}>
        {motes.map((_, i) => (
          <sprite key={i}>
            <spriteMaterial
              map={moteTex}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              opacity={0.62}
            />
          </sprite>
        ))}
      </group>
    </group>
  )
}

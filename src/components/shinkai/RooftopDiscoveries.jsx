import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ambientAudio } from '../../utils/ambientAudio.js'

export const ROOFTOP_DISCOVERIES = [
  {
    id: 'github-slab',
    label: 'ETCHED SLAB',
    title: 'GitHub Handle Stencil',
    detail: 'github.com/LightHostingFree',
    command: 'github',
    pos: [-2.05, 0.019, -3.15],
    size: [1.55, 0.62],
    rotY: 0.08,
    accent: '#00e5ff',
    lines: ['GH // HANDLE', '@LightHostingFree'],
  },
  {
    id: 'grate-egg',
    label: 'DRAIN STENCIL',
    title: 'Neo Delhi Easter Egg',
    detail: 'Hidden stencil etched near the central drainage grate.',
    command: 'egg',
    pos: [1.62, 0.019, -2.75],
    size: [1.35, 0.56],
    rotY: -0.05,
    accent: '#ff20c8',
    lines: ['EASTER EGG', 'CMD: egg'],
  },
  {
    id: 'repo-code',
    label: 'CABINET CODE',
    title: 'Active Repository Code',
    detail: 'LightHostingFree/register · sslgen.mayank.is-a.dev',
    command: 'projects',
    pos: [3.2, 0.019, -6.5],
    size: [1.45, 0.58],
    rotY: 0.24,
    accent: '#ffb86c',
    lines: ['REPO // ACTIVE', 'register · sslgen'],
  },
  {
    id: 'ac-glyph',
    label: 'NEON GLYPH',
    title: 'Rooftop Node 04',
    detail: 'Service glyph near the condenser stack.',
    command: 'skills',
    pos: [3.95, 0.019, -2.18],
    size: [1.18, 0.54],
    rotY: -0.26,
    accent: '#38f2a8',
    lines: ['NODE 04 // OK', 'CMD: skills'],
  },
  {
    id: 'devlab-coords',
    label: 'WAYPOINT',
    title: 'DEV.LAB Coordinates',
    detail: '28.6139° N, 77.2090° E — New Delhi Rooftop Lab',
    command: 'coords',
    pos: [-0.25, 0.019, -5.85],
    size: [1.58, 0.56],
    rotY: 0.0,
    accent: '#00e5ff',
    lines: ['28.6139N 77.2090E', '>> DEV.LAB'],
  },
]

function createDiscoveryTexture(lines, accent) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 192
  const ctx = c.getContext('2d')

  ctx.clearRect(0, 0, c.width, c.height)
  ctx.strokeStyle = accent
  ctx.lineWidth = 4
  ctx.strokeRect(10, 10, 492, 172)

  // Corner reticle ticks
  ctx.fillStyle = accent
  ctx.fillRect(10, 10, 26, 8)
  ctx.fillRect(476, 10, 26, 8)
  ctx.fillRect(10, 174, 26, 8)
  ctx.fillRect(476, 174, 26, 8)

  // Subtle scanline backing
  ctx.fillStyle = 'rgba(6, 14, 28, 0.58)'
  ctx.fillRect(14, 14, 484, 164)
  ctx.fillStyle = `${accent}18`
  for (let y = 18; y < 176; y += 8) {
    ctx.fillRect(14, y, 484, 2)
  }

  ctx.textAlign = 'center'
  ctx.shadowColor = accent
  ctx.shadowBlur = 16
  ctx.fillStyle = '#e8fbff'
  ctx.font = '700 34px "JetBrains Mono", monospace'
  ctx.fillText(lines[0], 256, 84)
  ctx.fillStyle = accent
  ctx.font = '600 30px "JetBrains Mono", monospace'
  ctx.fillText(lines[1], 256, 138)
  ctx.shadowBlur = 0

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function DiscoveryDecal({ item, cameraFxRef, dronePov, onSelectDiscovery }) {
  const matRef = useRef()
  const borderMatRef = useRef()
  const hoverRef = useRef(false)
  const revealRef = useRef(0)
  const pingedRef = useRef(false)

  const tex = useMemo(() => createDiscoveryTexture(item.lines, item.accent), [item.lines, item.accent])
  useEffect(() => () => tex.dispose(), [tex])

  useEffect(() => {
    return () => {
      if (hoverRef.current) document.body.style.cursor = 'auto'
    }
  }, [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const fx = cameraFxRef?.current
    const sx = fx?.droneSpotX ?? 99
    const sz = fx?.droneSpotZ ?? 99
    const dist = Math.hypot(sx - item.pos[0], sz - item.pos[2])

    // Reveal strongly when illuminated by drone spotlight; faint hint on close hover or during Drone POV
    let target = 0.04
    if (dist < 2.2) {
      target = THREE.MathUtils.clamp(1.0 - (dist / 2.2) * 0.45, 0.42, 1.0)
      if (dist < 1.35 && !pingedRef.current) {
        pingedRef.current = true
        ambientAudio.playDiscoveryReveal()
      }
    } else {
      if (dist > 3.6) pingedRef.current = false
      if (hoverRef.current) target = 0.85
      else if (dronePov) target = 0.16
    }

    revealRef.current = THREE.MathUtils.damp(revealRef.current, target, 4.5, dt)
    const pulse = 0.90 + 0.10 * Math.sin(state.clock.elapsedTime * 3.6 + item.pos[0])
    if (matRef.current) matRef.current.opacity = revealRef.current * 0.92 * pulse
    if (borderMatRef.current) borderMatRef.current.opacity = revealRef.current * 0.55 * pulse
  })

  return (
    <group
      position={item.pos}
      rotation={[0, item.rotY, 0]}
      onClick={(e) => {
        e.stopPropagation()
        ambientAudio.playDiscoveryReveal()
        onSelectDiscovery?.(item)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        hoverRef.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hoverRef.current = false
        document.body.style.cursor = 'auto'
      }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={item.size} />
        <meshBasicMaterial
          ref={matRef}
          map={tex}
          transparent
          opacity={0.05}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[item.size[0] * 0.42, item.size[0] * 0.45, 24]} />
        <meshBasicMaterial
          ref={borderMatRef}
          color={item.accent}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

export default function RooftopDiscoveries({ cameraFxRef, dronePov = false, onSelectDiscovery }) {
  return (
    <group name="rooftop-discoveries">
      {ROOFTOP_DISCOVERIES.map((item) => (
        <DiscoveryDecal
          key={item.id}
          item={item}
          cameraFxRef={cameraFxRef}
          dronePov={dronePov}
          onSelectDiscovery={onSelectDiscovery}
        />
      ))}
    </group>
  )
}

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { puddleRippleVertexShader, puddleRippleFragmentShader } from './shaders/puddleRippleShader.js'
import { bannerVertexShader, bannerFragmentShader } from './shaders/bannerShader.js'
import { hologramVertexShader, hologramFragmentShader } from './shaders/hologramShader.js'

function createPuddleMaps() {
  const size = 512
  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rctx = roughCanvas.getContext('2d')

  // Damp slate concrete base roughness (~0.72 => rgb ~184)
  rctx.fillStyle = 'rgb(186,186,186)'
  rctx.fillRect(0, 0, size, size)

  // Subtle concrete grain & tile joints
  for (let i = 0; i < 4200; i += 1) {
    const x = Math.random() * size
    const y = Math.random() * size
    const v = 165 + Math.floor(Math.random() * 48)
    rctx.fillStyle = `rgb(${v},${v},${v})`
    rctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3)
  }
  rctx.strokeStyle = 'rgb(218,218,218)'
  rctx.lineWidth = 2
  for (let p = 0; p < size; p += 64) {
    rctx.beginPath()
    rctx.moveTo(p, 0)
    rctx.lineTo(p, size)
    rctx.stroke()
    rctx.beginPath()
    rctx.moveTo(0, p)
    rctx.lineTo(size, p)
    rctx.stroke()
  }

  // Soft organic mirror puddles (dark => smooth glossy reflection)
  const puddles = [
    { x: 256, y: 245, rx: 145, ry: 72 },
    { x: 140, y: 310, rx: 88, ry: 52 },
    { x: 375, y: 295, rx: 95, ry: 48 },
    { x: 265, y: 375, rx: 120, ry: 44 },
    { x: 310, y: 155, rx: 92, ry: 40 },
    { x: 155, y: 175, rx: 72, ry: 34 },
  ]
  puddles.forEach(({ x, y, rx, ry }) => {
    const grad = rctx.createRadialGradient(x, y, rx * 0.15, x, y, rx)
    grad.addColorStop(0, 'rgb(16,16,16)')
    grad.addColorStop(0.65, 'rgb(34,34,34)')
    grad.addColorStop(1, 'rgba(186,186,186,0)')
    rctx.save()
    rctx.translate(x, y)
    rctx.scale(1, ry / rx)
    rctx.beginPath()
    rctx.arc(0, 0, rx, 0, Math.PI * 2)
    rctx.fillStyle = grad
    rctx.fill()
    rctx.restore()
  })

  const roughTex = new THREE.CanvasTexture(roughCanvas)
  roughTex.wrapS = roughTex.wrapT = THREE.ClampToEdgeWrapping
  roughTex.needsUpdate = true
  return roughTex
}

function createSignTexture(title, subtitle, accent = '#ff7a59', secondary = '#67d5ff') {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  ctx.clearRect(0, 0, 512, 256)
  ctx.fillStyle = 'rgba(18, 28, 48, 0.55)'
  ctx.fillRect(10, 10, 492, 236)

  // Corner brackets
  ctx.strokeStyle = accent
  ctx.lineWidth = 4
  const c = 26
  ;[
    [16, 16, 1, 1],
    [496, 16, -1, 1],
    [16, 240, 1, -1],
    [496, 240, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * c)
    ctx.lineTo(x, y)
    ctx.lineTo(x + dx * c, y)
    ctx.stroke()
  })

  // Top hairline
  ctx.fillStyle = secondary
  ctx.fillRect(42, 46, 76, 4)

  ctx.fillStyle = '#f8fafc'
  ctx.font = '700 44px "Space Grotesk", sans-serif'
  ctx.fillText(title, 42, 126)

  ctx.fillStyle = '#ffd180'
  ctx.font = '500 22px "JetBrains Mono", monospace'
  ctx.fillText(subtitle, 42, 178)

  ctx.fillStyle = 'rgba(103, 213, 255, 0.7)'
  ctx.font = '500 16px "JetBrains Mono", monospace'
  ctx.fillText('DEL // 28.61N 77.20E', 42, 214)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createVendingTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 384
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#18243a'
  ctx.fillRect(0, 0, 256, 384)

  // Glowing shelf panel
  ctx.fillStyle = '#263754'
  ctx.fillRect(20, 24, 216, 210)

  const rowColors = ['#ff7a59', '#ffd180', '#67d5ff', '#f4a261', '#7ae0c3', '#ff8e72']
  for (let r = 0; r < 3; r += 1) {
    const y = 38 + r * 66
    ctx.fillStyle = '#ffe9c4'
    ctx.fillRect(26, y + 48, 204, 4)
    for (let c = 0; c < 6; c += 1) {
      const x = 32 + c * 32
      ctx.fillStyle = rowColors[(r * 2 + c) % rowColors.length]
      ctx.fillRect(x, y + 10, 22, 34)
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.fillRect(x + 3, y + 14, 5, 20)
    }
  }

  // Dispense slot & coral button accent
  ctx.fillStyle = '#ff7a59'
  ctx.fillRect(168, 254, 62, 16)
  ctx.fillStyle = '#0e1626'
  ctx.fillRect(26, 286, 204, 68)
  ctx.strokeStyle = '#67d5ff'
  ctx.lineWidth = 2
  ctx.strokeRect(20, 24, 216, 210)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function AcUnit({ position, rotation = [0, 0, 0] }) {
  const fanRef = useRef()
  useFrame((_, delta) => {
    if (fanRef.current) fanRef.current.rotation.z += delta * 3.8
  })
  return (
    <group position={position} rotation={rotation}>
      {/* Contact shadow */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.55, 1.05]} />
        <meshBasicMaterial color="#060a14" transparent opacity={0.48} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[1.22, 0.92, 0.72]} />
        <meshStandardMaterial color="#25324a" roughness={0.78} metalness={0.35} />
      </mesh>
      {/* Top vents */}
      <mesh position={[0, 1.03, 0]}>
        <boxGeometry args={[1.26, 0.06, 0.76]} />
        <meshStandardMaterial color="#1d283d" roughness={0.8} metalness={0.4} />
      </mesh>
      {/* Fan grill recess */}
      <mesh position={[-0.2, 0.56, 0.37]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.04, 20]} />
        <meshStandardMaterial color="#101829" roughness={0.9} />
      </mesh>
      {/* Fan ring & spinning blades */}
      <group ref={fanRef} position={[-0.2, 0.56, 0.39]}>
        <mesh>
          <boxGeometry args={[0.52, 0.07, 0.02]} />
          <meshStandardMaterial color="#3c4f70" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.52, 0.07, 0.02]} />
          <meshStandardMaterial color="#3c4f70" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
      {/* Side fins */}
      {[0.28, 0.42, 0.56, 0.7, 0.84].map((y) => (
        <mesh key={y} position={[0.34, y, 0.365]}>
          <boxGeometry args={[0.36, 0.03, 0.02]} />
          <meshStandardMaterial color="#172235" />
        </mesh>
      ))}
    </group>
  )
}

function RooftopBanner({ position, colorA, colorB, windRef, phase = 0 }) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: phase },
      uWind: { value: 0.3 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    }),
    [colorA, colorB, phase]
  )
  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime + phase
    uniforms.uWind.value = THREE.MathUtils.lerp(uniforms.uWind.value, windRef.current, 0.04)
  })
  return (
    <group position={position}>
      {/* Pole & crossbar */}
      <mesh position={[0, 1.35, 0]}>
        <cylinderGeometry args={[0.028, 0.034, 2.7, 8]} />
        <meshStandardMaterial color="#405170" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0.26, 2.55, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.58, 8]} />
        <meshStandardMaterial color="#405170" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0.26, 1.78, 0]}>
        <planeGeometry args={[0.48, 1.5, 6, 16]} />
        <shaderMaterial
          vertexShader={bannerVertexShader}
          fragmentShader={bannerFragmentShader}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          transparent
        />
      </mesh>
    </group>
  )
}

function HoloSign({ position, rotation = [0, 0, 0], size = [3.6, 1.8], title, subtitle, color = '#1c2b48', accent = '#ff7a59', secondary = '#67d5ff' }) {
  const tex = useMemo(() => createSignTexture(title, subtitle, accent, secondary), [title, subtitle, accent, secondary])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
      uOpacity: { value: 0.24 },
    }),
    [color, accent]
  )
  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
  })
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <planeGeometry args={size} />
        <shaderMaterial
          vertexShader={hologramVertexShader}
          fragmentShader={hologramFragmentShader}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[size[0] * 0.96, size[1] * 0.94]} />
        <meshBasicMaterial map={tex} transparent opacity={0.92} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default function RooftopEnvironment({ tier, weather }) {
  const rippleUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uIntensity: { value: 0.1 } }),
    []
  )
  const beaconRef = useRef()
  const windRef = useRef(0.25)
  const roughMap = useMemo(() => createPuddleMaps(), [])
  const vendingTex = useMemo(() => createVendingTexture(), [])

  const targetRipple = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.65 : 0.1
  windRef.current = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.45 : 0.22

  useFrame((state) => {
    const t = state.clock.elapsedTime
    rippleUniforms.uTime.value = t
    rippleUniforms.uIntensity.value = THREE.MathUtils.lerp(rippleUniforms.uIntensity.value, targetRipple, 0.04)
    if (beaconRef.current) {
      const pulse = 0.4 + Math.max(0, Math.sin(t * 2.2)) ** 2 * 1.4
      beaconRef.current.intensity = pulse
    }
  })

  return (
    <group>
      {/* Wet Concrete Rooftop with Mirror Puddles */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[28, 18]} />
        {tier === 'low' ? (
          <meshStandardMaterial color="#1f2a42" roughnessMap={roughMap} roughness={0.62} metalness={0.35} />
        ) : (
          <MeshReflectorMaterial
            blur={[220, 60]}
            resolution={tier === 'high' ? 768 : 384}
            mixBlur={0.85}
            mixStrength={tier === 'high' ? 1.85 : 1.2}
            depthScale={0.28}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.2}
            color="#202c45"
            metalness={0.38}
            roughness={1}
            roughnessMap={roughMap}
            mirror={0.6}
          />
        )}
      </mesh>

      {/* Procedural expanding raindrop ripples */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -2]}>
        <planeGeometry args={[22, 13]} />
        <shaderMaterial
          vertexShader={puddleRippleVertexShader}
          fragmentShader={puddleRippleFragmentShader}
          uniforms={rippleUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Rooftop concrete parapet edges */}
      <mesh position={[0, 0.36, -10.8]}>
        <boxGeometry args={[28.4, 0.72, 0.52]} />
        <meshStandardMaterial color="#25324d" roughness={0.88} metalness={0.2} />
      </mesh>
      <mesh position={[-13.9, 0.36, -2]}>
        <boxGeometry args={[0.52, 0.72, 18]} />
        <meshStandardMaterial color="#222e47" roughness={0.88} metalness={0.2} />
      </mesh>
      <mesh position={[13.9, 0.36, -2]}>
        <boxGeometry args={[0.52, 0.72, 18]} />
        <meshStandardMaterial color="#222e47" roughness={0.88} metalness={0.2} />
      </mesh>

      {/* Steel safety railing bars */}
      {[1.05, 1.48].map((y) => (
        <mesh key={y} position={[0, y, -10.8]}>
          <boxGeometry args={[27.8, 0.055, 0.055]} />
          <meshStandardMaterial color="#4c5f82" metalness={0.78} roughness={0.32} />
        </mesh>
      ))}
      {Array.from({ length: 13 }, (_, i) => -12 + i * 2).map((x) => (
        <mesh key={x} position={[x, 1.08, -10.8]}>
          <boxGeometry args={[0.06, 0.86, 0.06]} />
          <meshStandardMaterial color="#3c4d6b" metalness={0.72} roughness={0.38} />
        </mesh>
      ))}

      {/* Rooftop access kiosk (left midground) */}
      <group position={[-7.8, 0, -5.2]}>
        <mesh position={[0, 1.75, 0]}>
          <boxGeometry args={[4.4, 3.5, 4.1]} />
          <meshStandardMaterial color="#202c44" roughness={0.84} metalness={0.22} />
        </mesh>
        {/* Parapet roof cap */}
        <mesh position={[0, 3.6, 0]}>
          <boxGeometry args={[4.7, 0.24, 4.4]} />
          <meshStandardMaterial color="#182236" roughness={0.8} metalness={0.35} />
        </mesh>
        {/* Warm tungsten doorway glow */}
        <mesh position={[2.22, 1.25, 0.3]}>
          <boxGeometry args={[0.06, 2.35, 1.35]} />
          <meshBasicMaterial color="#ffd180" toneMapped={false} />
        </mesh>
        {/* Awning */}
        <mesh position={[2.68, 2.55, 0.3]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[1.05, 0.08, 1.9]} />
          <meshStandardMaterial color="#344666" metalness={0.65} roughness={0.35} />
        </mesh>
        <pointLight position={[2.9, 1.7, 0.3]} color="#ffd180" intensity={8} distance={9} decay={2} />
      </group>

      {/* Rooftop vending machine (right midground) */}
      <group position={[7.4, 0, -6.2]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 1.18, 0]}>
          <boxGeometry args={[1.55, 2.36, 1.05]} />
          <meshStandardMaterial color="#24314a" roughness={0.55} metalness={0.5} />
        </mesh>
        <mesh position={[0, 1.18, 0.54]}>
          <planeGeometry args={[1.42, 2.18]} />
          <meshBasicMaterial map={vendingTex} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 1.35, 1.55]} color="#ff9e73" intensity={5.5} distance={7} decay={2} />
      </group>

      {/* AC condenser units & exhaust pipework */}
      <AcUnit position={[-5.2, 0, -2.5]} rotation={[0, 0.15, 0]} />
      <AcUnit position={[-3.6, 0, -2.8]} rotation={[0, 0.05, 0]} />
      <AcUnit position={[4.6, 0, -3.1]} rotation={[0, -0.25, 0]} />
      <AcUnit position={[5.6, 0, -8.8]} rotation={[0, -0.05, 0]} />

      {/* Floor exhaust conduits */}
      <mesh position={[0.4, 0.14, -9.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.14, 0.14, 8.6, 12]} />
        <meshStandardMaterial color="#30405e" metalness={0.68} roughness={0.42} />
      </mesh>
      <mesh position={[-4.5, 0.55, -8.8]}>
        <cylinderGeometry args={[0.24, 0.28, 1.1, 14]} />
        <meshStandardMaterial color="#2a3854" metalness={0.6} roughness={0.5} />
      </mesh>

      {/* Tall rooftop radio/broadcast tower (left rear) */}
      <group position={[-8.4, 3.5, -5.8]}>
        <mesh position={[0, 4.4, 0]}>
          <cylinderGeometry args={[0.09, 0.36, 8.8, 6]} />
          <meshStandardMaterial color="#3b4d6e" metalness={0.8} roughness={0.35} />
        </mesh>
        {[1.8, 3.8, 5.8, 7.6].map((y, idx) => (
          <mesh key={y} position={[0, y, 0]}>
            <torusGeometry args={[0.62 - idx * 0.11, 0.025, 8, 16]} />
            <meshStandardMaterial color="#4e6287" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        {/* Pulsing coral aviation beacon */}
        <mesh position={[0, 8.92, 0]}>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshBasicMaterial color="#ff5e43" toneMapped={false} />
        </mesh>
        <pointLight ref={beaconRef} position={[0, 8.95, 0]} color="#ff5e43" intensity={1.4} distance={14} decay={2} />
      </group>

      {/* Elevated water tank silhouette (far right rear) */}
      <group position={[10.4, 0, -8.4]}>
        {[
          [-0.7, -0.7],
          [0.7, -0.7],
          [-0.7, 0.7],
          [0.7, 0.7],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 1.65, lz]}>
            <boxGeometry args={[0.16, 3.3, 0.16]} />
            <meshStandardMaterial color="#2c3a56" metalness={0.65} roughness={0.48} />
          </mesh>
        ))}
        <mesh position={[0, 4.35, 0]}>
          <cylinderGeometry args={[1.38, 1.38, 2.2, 16]} />
          <meshStandardMaterial color="#26344e" roughness={0.78} metalness={0.32} />
        </mesh>
        <mesh position={[0, 5.75, 0]}>
          <coneGeometry args={[1.48, 0.85, 16]} />
          <meshStandardMaterial color="#1d283f" roughness={0.82} metalness={0.3} />
        </mesh>
      </group>

      {/* Fluttering Shinkai dusk rooftop pennants */}
      <RooftopBanner position={[-9.5, 0.72, -10.4]} colorA="#ff7a59" colorB="#ffd180" windRef={windRef} phase={0} />
      <RooftopBanner position={[2.2, 0.72, -10.4]} colorA="#67d5ff" colorB="#2b4570" windRef={windRef} phase={1.7} />
      <RooftopBanner position={[9.1, 0.72, -10.4]} colorA="#ffd180" colorB="#ff7a59" windRef={windRef} phase={3.1} />

      {/* Diegetic floating holographic signs anchored on the right skyline edge */}
      <HoloSign
        position={[1.9, 3.85, -9.8]}
        rotation={[0, -0.14, 0]}
        size={[2.95, 1.45]}
        title="DEV.LAB"
        subtitle="PYTHON · JS · EDGE"
        accent="#ff7a59"
        secondary="#ffd180"
      />
      <HoloSign
        position={[6.2, 3.15, -9.2]}
        rotation={[0, -0.28, 0]}
        size={[3.5, 1.72]}
        title="ANIME 129+"
        subtitle="ROOFTOP CINEMA"
        accent="#67d5ff"
        secondary="#ff7a59"
      />

      {/* Thin glowing rail strip lighting along rooftop curb */}
      <mesh position={[0, 0.74, -10.52]}>
        <boxGeometry args={[24, 0.035, 0.035]} />
        <meshBasicMaterial color="#ff966e" toneMapped={false} />
      </mesh>
    </group>
  )
}

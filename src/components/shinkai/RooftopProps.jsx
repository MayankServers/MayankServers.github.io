import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Crisp procedural canvas textures for industrial signage, vending marquee, & NFC terminal
// ---------------------------------------------------------------------------

function createWarningSignTexture(title, subtitle, accent = '#f2b138', darkBg = '#14171d') {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 160
  const ctx = c.getContext('2d')

  ctx.fillStyle = darkBg
  ctx.fillRect(0, 0, 256, 160)

  // Hazard stripe header bar
  ctx.save()
  ctx.beginPath()
  ctx.rect(8, 8, 240, 32)
  ctx.clip()
  ctx.fillStyle = accent
  ctx.fillRect(8, 8, 240, 32)
  ctx.fillStyle = '#111419'
  for (let x = -32; x < 280; x += 24) {
    ctx.beginPath()
    ctx.moveTo(x, 40)
    ctx.lineTo(x + 12, 40)
    ctx.lineTo(x + 26, 8)
    ctx.lineTo(x + 14, 8)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  ctx.strokeStyle = accent
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, 240, 144)

  ctx.fillStyle = accent
  ctx.font = '800 28px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(title, 128, 92)

  ctx.fillStyle = '#cfd6e2'
  ctx.font = '600 16px "JetBrains Mono", monospace'
  ctx.fillText(subtitle, 128, 126)

  // Subtle weathered grime corners
  const g = ctx.createRadialGradient(128, 80, 52, 128, 80, 160)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(8,10,14,0.45)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 160)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function createVendingMarqueeTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 96
  const ctx = c.getContext('2d')

  const g = ctx.createLinearGradient(0, 0, 512, 0)
  g.addColorStop(0, '#ff784f')
  g.addColorStop(0.55, '#ffd085')
  g.addColorStop(1, '#58d4f5')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 96)

  ctx.fillStyle = 'rgba(10,16,28,0.88)'
  ctx.fillRect(10, 10, 492, 76)

  ctx.fillStyle = '#eef5ff'
  ctx.font = '800 30px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText('NEO-DELHI // DRINKS 24H', 256, 54)

  ctx.fillStyle = '#67e0ff'
  ctx.font = '600 14px "JetBrains Mono", monospace'
  ctx.fillText('HOT CHAI · COLD SODA · SECTOR 01', 256, 76)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function createNfcTerminalTexture() {
  const c = document.createElement('canvas')
  c.width = 160
  c.height = 192
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#090f18'
  ctx.fillRect(0, 0, 160, 192)
  ctx.strokeStyle = '#38c8f2'
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, 148, 180)

  ctx.fillStyle = '#0f2033'
  ctx.fillRect(16, 18, 128, 56)
  ctx.fillStyle = '#6ee4ff'
  ctx.font = '800 22px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText('₹130', 80, 46)
  ctx.fillStyle = '#ffb56b'
  ctx.font = '700 12px "JetBrains Mono", monospace'
  ctx.fillText('TAP / NFC', 80, 66)

  // Contactless NFC wave icon
  ctx.strokeStyle = '#5eead4'
  ctx.lineWidth = 4
  ;[16, 28, 40].forEach((r) => {
    ctx.beginPath()
    ctx.arc(80, 142, r, -Math.PI * 0.78, -Math.PI * 0.22)
    ctx.stroke()
  })
  ctx.fillStyle = '#5eead4'
  ctx.beginPath()
  ctx.arc(80, 142, 6, 0, Math.PI * 2)
  ctx.fill()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

// ---------------------------------------------------------------------------
// 1. REALISTIC 3D VENDING MACHINE (individual 3D cans/bottles/cartons, glass, controls, NFC terminal)
// ---------------------------------------------------------------------------

const SHELF_ITEMS = {
  // Shelf 1: Chilled aluminum cans
  cans: [
    { x: -0.45, color: '#e85d44', band: '#ffd085' }, // Coral Chai
    { x: -0.32, color: '#38bce8', band: '#d6f4ff' }, // Storm Soda
    { x: -0.19, color: '#e8a83c', band: '#fff0cc' }, // Mango Fizz
    { x: -0.06, color: '#47b881', band: '#d3f9e6' }, // Matcha Mist
    { x: 0.07, color: '#8f68e8', band: '#e6dcff' },  // Lotus Berry
    { x: 0.20, color: '#d94862', band: '#ffd4dc' },  // Hibiscus
    { x: 0.33, color: '#3c547a', band: '#67d5ff' },  // Night Volt
    { x: 0.46, color: '#cbd5e1', band: '#ff7a59' },  // Zero Silver
  ],
  // Shelf 2: Lathed PET bottles
  bottles: [
    { x: -0.42, color: '#6fd4f5' },
    { x: -0.28, color: '#f29e4c' },
    { x: -0.14, color: '#e85c6b' },
    { x: 0.00, color: '#5ed9a8' },
    { x: 0.14, color: '#9ab4ff' },
    { x: 0.28, color: '#f5cb5c' },
    { x: 0.42, color: '#d47458' },
  ],
  // Shelf 3: Tall energy cans + tetra juice packs
  bottom: [
    { x: -0.43, type: 'tall', color: '#2b3a55', band: '#4bd8ff' },
    { x: -0.30, type: 'tall', color: '#3a2229', band: '#ff6d4d' },
    { x: -0.17, type: 'tall', color: '#1f362e', band: '#5eead4' },
    { x: -0.04, type: 'box', color: '#e88b3c' },
    { x: 0.10, type: 'box', color: '#4d7ec7' },
    { x: 0.24, type: 'box', color: '#c7566e' },
    { x: 0.38, type: 'tall', color: '#d8dee9', band: '#f5a536' },
  ],
}

export function VendingMachine({
  position = [7.4, 0, -6.2],
  rotation = [0, -0.45, 0],
  metalMaps,
  onInspectVending,
  vendLightRef,
  vendStripLeftRef,
  vendStripRightRef,
  vendScreenMatRef,
  neonCoralBase,
  neonCyanBase,
}) {
  const marqueeTex = useMemo(() => createVendingMarqueeTexture(), [])
  const nfcTex = useMemo(() => createNfcTerminalTexture(), [])

  const bottleGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.042, 0.0),
      new THREE.Vector2(0.044, 0.12),
      new THREE.Vector2(0.040, 0.16),
      new THREE.Vector2(0.022, 0.205),
      new THREE.Vector2(0.017, 0.235),
      new THREE.Vector2(0.020, 0.242),
      new THREE.Vector2(0.0, 0.242),
    ]
    return new THREE.LatheGeometry(pts, 14)
  }, [])

  useEffect(() => {
    return () => {
      marqueeTex.dispose()
      nfcTex.dispose()
      bottleGeo.dispose()
    }
  }, [marqueeTex, nfcTex, bottleGeo])

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation()
        onInspectVending?.()
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      {/* Concrete plinth pad with corner anchor bolts */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[1.92, 0.08, 1.38]} />
        <meshStandardMaterial color="#1d2330" roughness={0.9} metalness={0.08} />
      </mesh>
      {[[-0.86, -0.58], [0.86, -0.58], [-0.86, 0.58], [0.86, 0.58]].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.088, bz]}>
          <cylinderGeometry args={[0.026, 0.026, 0.02, 6]} />
          <meshStandardMaterial color="#4b586e" roughness={0.45} metalness={0.85} />
        </mesh>
      ))}

      {/* ====== HOLLOW STEEL CABINET SHELL (creates real deep recessed display bay!) ====== */}
      {/* Back wall */}
      <mesh position={[0, 1.24, -0.34]} castShadow receiveShadow>
        <boxGeometry args={[1.62, 2.32, 0.42]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.7}
          color="#5c687a"
        />
      </mesh>
      {/* Left side wall */}
      <mesh position={[-0.75, 1.24, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.32, 0.62]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.74}
        />
      </mesh>
      {/* Right control / payment column */}
      <mesh position={[0.65, 1.24, 0.15]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 2.32, 0.64]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.72}
        />
      </mesh>
      {/* Lower chassis & pickup bin skirt */}
      <mesh position={[-0.1, 0.42, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.68, 0.62]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.68}
          color="#3f4b5e"
        />
      </mesh>
      {/* Top marquee fascia header */}
      <mesh position={[-0.1, 2.18, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.44, 0.62]} />
        <meshStandardMaterial color="#1f2836" roughness={0.44} metalness={0.76} />
      </mesh>

      {/* Recessed cool-white/warm back interior liner of display cavity */}
      <mesh position={[-0.1, 1.36, -0.12]}>
        <planeGeometry args={[1.14, 1.18]} />
        <meshStandardMaterial color="#2a3548" emissive="#5b7aa8" emissiveIntensity={0.28} roughness={0.55} />
      </mesh>
      {/* Subtle left/right interior side reflector walls */}
      <mesh position={[-0.67, 1.36, 0.16]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.56, 1.18]} />
        <meshStandardMaterial color="#3c495e" emissive="#4d688f" emissiveIntensity={0.22} roughness={0.48} />
      </mesh>
      <mesh position={[0.47, 1.36, 0.16]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.56, 1.18]} />
        <meshStandardMaterial color="#3c495e" emissive="#4d688f" emissiveIntensity={0.22} roughness={0.48} />
      </mesh>

      {/* Sloped rain hood canopy with warm downward drip-edge LED */}
      <mesh position={[0, 2.44, 0.18]} rotation={[0.08, 0, 0]} castShadow>
        <boxGeometry args={[1.82, 0.08, 1.32]} />
        <meshStandardMaterial color="#202a3b" roughness={0.42} metalness={0.82} />
      </mesh>
      <mesh position={[-0.08, 2.38, 0.56]}>
        <boxGeometry args={[1.38, 0.022, 0.032]} />
        <meshBasicMaterial color={[1.3, 1.08, 0.82]} toneMapped={false} />
      </mesh>

      {/* Side louver vents & conduit junction box feeding floor cables */}
      {[0.55, 0.68, 0.81, 0.94, 1.07].map((ly) => (
        <mesh key={ly} position={[-0.815, ly, -0.04]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.032, 0.045, 0.56]} />
          <meshStandardMaterial color="#151d29" roughness={0.55} metalness={0.78} />
        </mesh>
      ))}
      <mesh position={[-0.87, 0.26, 0.24]} castShadow>
        <boxGeometry args={[0.16, 0.34, 0.24]} />
        <meshStandardMaterial color="#2a364a" roughness={0.48} metalness={0.78} />
      </mesh>

      {/* Backlit marquee header display (`NEO-DELHI // DRINKS 24H`) */}
      <mesh position={[-0.1, 2.18, 0.456]}>
        <planeGeometry args={[1.14, 0.26]} />
        <meshStandardMaterial
          ref={vendScreenMatRef}
          map={marqueeTex}
          emissiveMap={marqueeTex}
          emissive="#ffffff"
          emissiveIntensity={0.88}
          roughness={0.28}
        />
      </mesh>

      {/* ====== 3 REAL 3D SHELVES STOCKED WITH INDIVIDUAL CANS, BOTTLES, CARTONS & LED STRIPS ====== */}
      {[1.58, 1.21, 0.84].map((sy, idx) => (
        <group key={sy} position={[-0.1, sy, 0.14]}>
          {/* Steel perforated shelf deck */}
          <mesh receiveShadow>
            <boxGeometry args={[1.14, 0.025, 0.48]} />
            <meshStandardMaterial color="#364256" roughness={0.42} metalness={0.82} />
          </mesh>
          {/* Front retaining wire rail */}
          <mesh position={[0, 0.042, 0.22]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 1.12, 6]} />
            <meshStandardMaterial color="#a6b5c8" roughness={0.26} metalness={0.9} />
          </mesh>
          {/* Internal warm-white shelf LED lighting bar illuminating drinks from above */}
          <mesh position={[0, 0.33, 0.16]}>
            <boxGeometry args={[1.08, 0.016, 0.042]} />
            <meshBasicMaterial color={idx === 1 ? [1.05, 1.15, 1.25] : [1.28, 1.14, 0.92]} toneMapped={false} />
          </mesh>
          {/* Physical row of tiny glowing selection push-buttons along shelf front lip */}
          {Array.from({ length: 7 }, (_, bi) => {
            const bx = -0.44 + bi * 0.145
            return (
              <group key={bi} position={[bx, -0.028, 0.245]}>
                <mesh>
                  <boxGeometry args={[0.088, 0.028, 0.024]} />
                  <meshStandardMaterial color="#1b2330" roughness={0.4} metalness={0.6} />
                </mesh>
                <mesh position={[0, 0, 0.015]}>
                  <boxGeometry args={[0.056, 0.012, 0.008]} />
                  <meshBasicMaterial color={bi % 3 === 0 ? '#5cd6ff' : '#ffb86b'} />
                </mesh>
              </group>
            )
          })}
        </group>
      ))}

      {/* Shelf 1: 8 Individual 3D Aluminum Soda Cans (with metallic lid chimes + second row depth!) */}
      {SHELF_ITEMS.cans.map((can, i) => (
        <group key={`can-${i}`} position={[-0.1 + can.x, 1.675, 0.22]}>
          {[0, -0.14].map((rz, row) => (
            <group key={row} position={[0, 0, rz]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.042, 0.042, 0.165, 12]} />
                <meshStandardMaterial color={can.color} roughness={0.28} metalness={0.68} />
              </mesh>
              <mesh position={[0, 0.005, 0]}>
                <cylinderGeometry args={[0.043, 0.043, 0.045, 12]} />
                <meshStandardMaterial color={can.band} roughness={0.34} metalness={0.35} />
              </mesh>
              <mesh position={[0, 0.086, 0]}>
                <cylinderGeometry args={[0.036, 0.041, 0.012, 12]} />
                <meshStandardMaterial color="#dce4ef" roughness={0.22} metalness={0.94} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Shelf 2: 7 Individual Lathed 3D PET Bottles with colored caps & labels */}
      {SHELF_ITEMS.bottles.map((bt, i) => (
        <group key={`bot-${i}`} position={[-0.1 + bt.x, 1.225, 0.21]}>
          {[0, -0.14].map((rz, row) => (
            <group key={row} position={[0, 0, rz]}>
              <mesh geometry={bottleGeo}>
                <meshStandardMaterial color={bt.color} roughness={0.14} metalness={0.28} transparent opacity={0.86} />
              </mesh>
              <mesh position={[0, 0.095, 0]}>
                <cylinderGeometry args={[0.0445, 0.0445, 0.056, 12]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.55} metalness={0.1} />
              </mesh>
              <mesh position={[0, 0.246, 0]}>
                <cylinderGeometry args={[0.021, 0.021, 0.024, 10]} />
                <meshStandardMaterial color={bt.color} roughness={0.4} metalness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Shelf 3: Tall energy cans & tetra juice cartons */}
      {SHELF_ITEMS.bottom.map((it, i) => (
        <group key={`btm-${i}`} position={[-0.1 + it.x, 0.855, 0.22]}>
          {it.type === 'tall' ? (
            <group position={[0, 0.11, 0]}>
              <mesh>
                <cylinderGeometry args={[0.040, 0.040, 0.22, 12]} />
                <meshStandardMaterial color={it.color} roughness={0.3} metalness={0.72} />
              </mesh>
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.041, 0.041, 0.055, 12]} />
                <meshStandardMaterial color={it.band} roughness={0.3} metalness={0.45} />
              </mesh>
              <mesh position={[0, 0.112, 0]}>
                <cylinderGeometry args={[0.035, 0.04, 0.01, 12]} />
                <meshStandardMaterial color="#dce4ef" roughness={0.22} metalness={0.94} />
              </mesh>
            </group>
          ) : (
            <group position={[0, 0.10, 0]}>
              <mesh>
                <boxGeometry args={[0.095, 0.195, 0.075]} />
                <meshStandardMaterial color={it.color} roughness={0.58} metalness={0.12} />
              </mesh>
              <mesh position={[0, 0.035, 0.038]}>
                <boxGeometry args={[0.072, 0.042, 0.008]} />
                <meshStandardMaterial color="#f5f0e6" roughness={0.6} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Transparent reflective protective front glass panel framing the 3D cans */}
      <mesh position={[-0.1, 1.38, 0.445]}>
        <planeGeometry args={[1.16, 1.18]} />
        <meshStandardMaterial
          color="#a8d8f8"
          transparent
          opacity={0.13}
          roughness={0.05}
          metalness={0.72}
          depthWrite={false}
        />
      </mesh>
      {/* Brushed stainless glass perimeter trim rails */}
      <mesh position={[-0.1, 1.96, 0.458]}><boxGeometry args={[1.2, 0.04, 0.03]} /><meshStandardMaterial color="#7b8aa0" roughness={0.34} metalness={0.86} /></mesh>
      <mesh position={[-0.1, 0.78, 0.458]}><boxGeometry args={[1.2, 0.04, 0.03]} /><meshStandardMaterial color="#7b8aa0" roughness={0.34} metalness={0.86} /></mesh>

      {/* Recessed lower pickup dispensing chute bin with push-flap */}
      <group position={[-0.1, 0.36, 0.455]}>
        <mesh>
          <boxGeometry args={[0.92, 0.38, 0.04]} />
          <meshStandardMaterial color="#18202c" roughness={0.52} metalness={0.78} />
        </mesh>
        <mesh position={[0, -0.02, -0.02]}>
          <boxGeometry args={[0.82, 0.28, 0.04]} />
          <meshStandardMaterial color="#070a10" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.03, 0.015]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[0.78, 0.16, 0.018]} />
          <meshStandardMaterial color="#4c596e" roughness={0.36} metalness={0.84} />
        </mesh>
      </group>

      {/* ====== RIGHT CONTROL COLUMN: NFC Payment Terminal, Card Slot, Coin Return & Keypad ====== */}
      <group position={[0.65, 1.24, 0.478]}>
        {/* NFC / Price LCD payment terminal */}
        <mesh position={[0, 0.16, 0.02]}>
          <boxGeometry args={[0.22, 0.28, 0.04]} />
          <meshStandardMaterial color="#111824" roughness={0.35} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.16, 0.044]}>
          <planeGeometry args={[0.18, 0.22]} />
          <meshBasicMaterial map={nfcTex} toneMapped={false} />
        </mesh>
        {/* Card reader slot with green ready LED */}
        <mesh position={[0, -0.06, 0.02]}>
          <boxGeometry args={[0.20, 0.08, 0.038]} />
          <meshStandardMaterial color="#253042" roughness={0.42} metalness={0.82} />
        </mesh>
        <mesh position={[0, -0.06, 0.041]}>
          <boxGeometry args={[0.12, 0.012, 0.01]} />
          <meshStandardMaterial color="#05080d" roughness={0.9} />
        </mesh>
        <mesh position={[0.075, -0.035, 0.041]}>
          <sphereGeometry args={[0.01, 8, 8]} />
          <meshBasicMaterial color="#4ade80" />
        </mesh>
        {/* Coin slot & return lever + pocket */}
        <mesh position={[0, -0.22, 0.02]}>
          <boxGeometry args={[0.18, 0.12, 0.03]} />
          <meshStandardMaterial color="#313e52" roughness={0.4} metalness={0.82} />
        </mesh>
        <mesh position={[-0.04, -0.22, 0.038]}>
          <boxGeometry args={[0.012, 0.055, 0.012]} />
          <meshStandardMaterial color="#06090f" />
        </mesh>
        <mesh position={[0.04, -0.22, 0.04]}>
          <boxGeometry args={[0.042, 0.034, 0.018]} />
          <meshStandardMaterial color="#8795aa" roughness={0.32} metalness={0.88} />
        </mesh>
      </group>

      {/* Corner extruded bumper rails + flickering side neon tubes */}
      {[-0.81, 0.81].map((cx) => (
        <mesh key={cx} position={[cx, 1.24, 0.455]}>
          <boxGeometry args={[0.052, 2.34, 0.075]} />
          <meshStandardMaterial color="#2b3648" roughness={0.38} metalness={0.84} />
        </mesh>
      ))}
      <mesh position={[-0.82, 1.24, 0.495]}>
        <boxGeometry args={[0.028, 2.24, 0.028]} />
        <meshBasicMaterial ref={vendStripLeftRef} color={neonCoralBase} toneMapped={false} />
      </mesh>
      <mesh position={[0.82, 1.24, 0.495]}>
        <boxGeometry args={[0.028, 2.24, 0.028]} />
        <meshBasicMaterial ref={vendStripRightRef} color={neonCyanBase} toneMapped={false} />
      </mesh>

      <pointLight ref={vendLightRef} position={[-0.05, 1.38, 1.65]} color="#ff9e78" intensity={5.6} distance={9.5} decay={2} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// 2. INDUSTRIAL WATER TANK (flanged steel drum, X-bracing, caged ladder, catwalk railing, gate valve piping)
// ---------------------------------------------------------------------------

export function IndustrialWaterTank({ position = [10.4, 0, -8.4], metalMaps }) {
  const tankSignTex = useMemo(() => createWarningSignTexture('TANK 01', 'PRESSURIZED', '#f2b138', '#151922'), [])
  useEffect(() => () => tankSignTex.dispose(), [tankSignTex])

  return (
    <group position={position}>
      {/* Chamfered concrete footing pads & anchor bolts */}
      {[[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]].map(([lx, lz], i) => (
        <group key={i}>
          <mesh position={[lx, 0.1, lz]} receiveShadow castShadow>
            <boxGeometry args={[0.42, 0.2, 0.42]} />
            <meshStandardMaterial color="#252c38" roughness={0.9} metalness={0.08} />
          </mesh>
          <mesh position={[lx, 0.21, lz]}>
            <boxGeometry args={[0.24, 0.03, 0.24]} />
            <meshStandardMaterial color="#3c495e" roughness={0.5} metalness={0.82} />
          </mesh>
          <mesh position={[lx, 1.72, lz]} castShadow>
            <boxGeometry args={[0.14, 3.24, 0.14]} />
            <meshStandardMaterial color="#314159" metalness={0.78} roughness={0.44} />
          </mesh>
        </group>
      ))}

      {/* Tie beams & diagonal X-bracing with turnbuckle sleeves */}
      {[1.1, 2.2].map((y) => (
        <group key={`tie-${y}`} position={[0, y, 0]}>
          <mesh position={[0, 0, 0.82]}><boxGeometry args={[1.72, 0.075, 0.075]} /><meshStandardMaterial color="#28364a" metalness={0.78} roughness={0.48} /></mesh>
          <mesh position={[0, 0, -0.82]}><boxGeometry args={[1.72, 0.075, 0.075]} /><meshStandardMaterial color="#28364a" metalness={0.78} roughness={0.48} /></mesh>
          <mesh position={[0.82, 0, 0]}><boxGeometry args={[0.075, 0.075, 1.72]} /><meshStandardMaterial color="#28364a" metalness={0.78} roughness={0.48} /></mesh>
          <mesh position={[-0.82, 0, 0]}><boxGeometry args={[0.075, 0.075, 1.72]} /><meshStandardMaterial color="#28364a" metalness={0.78} roughness={0.48} /></mesh>
        </group>
      ))}
      {[1, -1].map((s) => (
        <group key={`xb-${s}`}>
          <mesh position={[0, 1.65, s * 0.82]} rotation={[0, 0, 0.78]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 6]} />
            <meshStandardMaterial color="#36465d" metalness={0.8} roughness={0.42} />
          </mesh>
          <mesh position={[0, 1.65, s * 0.82]} rotation={[0, 0, -0.78]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 6]} />
            <meshStandardMaterial color="#36465d" metalness={0.8} roughness={0.42} />
          </mesh>
          {/* Central turnbuckle coupler */}
          <mesh position={[0, 1.65, s * 0.82]}>
            <cylinderGeometry args={[0.042, 0.042, 0.14, 6]} />
            <meshStandardMaterial color="#6e4b3c" metalness={0.72} roughness={0.56} />
          </mesh>
        </group>
      ))}

      {/* Circular steel maintenance catwalk deck, toe-kick, vertical stanchions & full handrails */}
      <mesh position={[0, 3.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.82, 1.82, 0.1, 24]} />
        <meshStandardMaterial color="#2a3648" metalness={0.74} roughness={0.52} />
      </mesh>
      <mesh position={[0, 3.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.79, 0.022, 6, 28]} />
        <meshStandardMaterial color="#586a84" metalness={0.82} roughness={0.38} />
      </mesh>
      <mesh position={[0, 3.74, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.79, 0.025, 6, 28]} />
        <meshStandardMaterial color="#586a84" metalness={0.84} roughness={0.32} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const ang = (i / 12) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(ang) * 1.79, 3.52, Math.sin(ang) * 1.79]}>
            <cylinderGeometry args={[0.02, 0.02, 0.48, 6]} />
            <meshStandardMaterial color="#465770" metalness={0.82} roughness={0.36} />
          </mesh>
        )
      })}

      {/* Riveted weathered steel tank drum, flanged tension hoops & manhole cover */}
      <mesh position={[0, 4.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.38, 1.38, 2.3, 24]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.42}
          color="#8d99ad"
        />
      </mesh>
      {[3.55, 4.02, 4.48, 4.94, 5.4].map((hy) => (
        <mesh key={hy} position={[0, hy, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.41, 0.032, 6, 28]} />
          <meshStandardMaterial color="#212b3b" metalness={0.84} roughness={0.38} />
        </mesh>
      ))}
      {/* Bolted circular inspection manhole + pressure gauge */}
      <mesh position={[-0.95, 3.88, 1.0]} rotation={[0, -0.76, Math.PI / 2]}>
        <cylinderGeometry args={[0.26, 0.26, 0.1, 14]} />
        <meshStandardMaterial color="#37455b" metalness={0.78} roughness={0.42} />
      </mesh>
      {/* Tank ID warning plate */}
      <mesh position={[-0.58, 4.7, 1.28]} rotation={[0, -0.42, 0]}>
        <planeGeometry args={[0.72, 0.44]} />
        <meshStandardMaterial map={tankSignTex} roughness={0.58} metalness={0.3} />
      </mesh>

      {/* Conical weathered roof, raised cap finial, hatch & gooseneck overflow vent pipe */}
      <mesh position={[0, 5.95, 0]} castShadow>
        <coneGeometry args={[1.50, 0.92, 24]} />
        <meshStandardMaterial color="#232f40" roughness={0.7} metalness={0.48} />
      </mesh>
      <mesh position={[0, 6.46, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.2, 10]} />
        <meshStandardMaterial color="#3a4961" roughness={0.42} metalness={0.8} />
      </mesh>
      <mesh position={[0.45, 5.82, 0.56]}>
        <boxGeometry args={[0.4, 0.16, 0.4]} />
        <meshStandardMaterial color="#324056" metalness={0.78} roughness={0.44} />
      </mesh>

      {/* Caged vertical maintenance ladder with wrap-around safety hoops */}
      <group position={[-1.52, 2.75, 0.18]}>
        <mesh position={[0, 0, -0.18]}><boxGeometry args={[0.04, 5.5, 0.04]} /><meshStandardMaterial color="#46566e" metalness={0.82} roughness={0.36} /></mesh>
        <mesh position={[0, 0, 0.18]}><boxGeometry args={[0.04, 5.5, 0.04]} /><meshStandardMaterial color="#46566e" metalness={0.82} roughness={0.36} /></mesh>
        {Array.from({ length: 13 }, (_, i) => -2.4 + i * 0.4).map((ry) => (
          <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.36, 6]} />
            <meshStandardMaterial color="#677790" metalness={0.84} roughness={0.34} />
          </mesh>
        ))}
        {/* Wrap-around circular safety cage hoops above 1.9m */}
        {[-0.2, 0.6, 1.4, 2.2].map((hy) => (
          <mesh key={hy} position={[-0.24, hy, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.29, 0.014, 6, 14, Math.PI * 1.45]} />
            <meshStandardMaterial color="#3c4b63" metalness={0.82} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* Flanged industrial downcomer pipe, manifold block & red gate-valve wheel */}
      <group position={[-0.32, 0, 0.94]}>
        <mesh position={[0, 1.65, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 3.3, 12]} />
          <meshStandardMaterial color="#435269" metalness={0.76} roughness={0.42} />
        </mesh>
        {[0.8, 1.65, 2.5].map((fy) => (
          <mesh key={fy} position={[0, fy, 0]}>
            <cylinderGeometry args={[0.155, 0.155, 0.055, 12]} />
            <meshStandardMaterial color="#2c3749" metalness={0.82} roughness={0.44} />
          </mesh>
        ))}
        {/* Floor manifold collar & elbow */}
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.42, 0.2, 0.42]} />
          <meshStandardMaterial color="#252e3c" roughness={0.85} metalness={0.2} />
        </mesh>
        {/* Red cast-iron gate-valve handwheel */}
        <group position={[0, 1.18, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.025, 0.025, 0.2, 6]} />
            <meshStandardMaterial color="#46566e" metalness={0.84} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.11, 0.018, 6, 14]} />
            <meshStandardMaterial color="#c43d2c" roughness={0.5} metalness={0.35} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// 3. UPGRADED HVAC / VENTILATION UNIT (concrete plinth, wire fan grille, 5-blade impeller, copper pipes)
// ---------------------------------------------------------------------------

export function AcUnit({ position, rotation = [0, 0, 0], metalMaps }) {
  const fanRef = useRef()
  useFrame((_, delta) => {
    if (fanRef.current) fanRef.current.rotation.z += Math.min(delta, 0.05) * 4.2
  })
  return (
    <group position={position} rotation={rotation}>
      {/* Low concrete equipment curbing plinth */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[1.38, 0.08, 0.88]} />
        <meshStandardMaterial color="#262d3a" roughness={0.92} metalness={0.08} />
      </mesh>
      {/* Rubber vibration-isolation mounts */}
      {[[-0.5, -0.26], [0.5, -0.26], [-0.5, 0.26], [0.5, 0.26]].map(([fx, fz], i) => (
        <mesh key={i} position={[fx, 0.105, fz]} castShadow receiveShadow>
          <boxGeometry args={[0.14, 0.06, 0.12]} />
          <meshStandardMaterial color="#10151d" roughness={0.94} />
        </mesh>
      ))}
      {/* Main steel condenser housing */}
      <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.24, 0.92, 0.72]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          normalScale={[0.68, 0.68]}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.58}
        />
      </mesh>
      {/* Beveled overhang top service lid */}
      <mesh position={[0, 1.07, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.06, 0.78]} />
        <meshStandardMaterial color="#1d2736" roughness={0.56} metalness={0.68} />
      </mesh>
      {/* Deep recessed fan shroud cavity */}
      <mesh position={[-0.2, 0.59, 0.365]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.045, 24]} />
        <meshStandardMaterial color="#090d14" roughness={0.94} />
      </mesh>
      {/* Spinning 5-blade curved impeller */}
      <group ref={fanRef} position={[-0.2, 0.59, 0.382]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.04, 12]} />
          <meshStandardMaterial color="#2a3446" metalness={0.8} roughness={0.35} />
        </mesh>
        {[0, 1, 2, 3, 4].map((bi) => {
          const ang = (bi / 5) * Math.PI * 2
          return (
            <group key={bi} rotation={[0, 0, ang]}>
              <mesh position={[0.16, 0, 0]} rotation={[0.28, 0, 0]}>
                <boxGeometry args={[0.24, 0.085, 0.012]} />
                <meshStandardMaterial color="#42546e" metalness={0.76} roughness={0.34} />
              </mesh>
            </group>
          )
        })}
      </group>
      {/* Concentric protective wire fan guard rings + crossbars */}
      {[0.32, 0.21, 0.11].map((r) => (
        <mesh key={r} position={[-0.2, 0.59, 0.405]}>
          <torusGeometry args={[r, 0.011, 6, 28]} />
          <meshStandardMaterial color="#586a84" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}
      <mesh position={[-0.2, 0.59, 0.406]}><boxGeometry args={[0.64, 0.012, 0.012]} /><meshStandardMaterial color="#4c5c73" metalness={0.82} /></mesh>
      <mesh position={[-0.2, 0.59, 0.406]} rotation={[0, 0, Math.PI / 2]}><boxGeometry args={[0.64, 0.012, 0.012]} /><meshStandardMaterial color="#4c5c73" metalness={0.82} /></mesh>

      {/* Angled condenser louver slats */}
      {[0.28, 0.40, 0.52, 0.64, 0.76, 0.88].map((y) => (
        <mesh key={y} position={[0.36, y + 0.02, 0.366]} rotation={[0.28, 0, 0]}>
          <boxGeometry args={[0.36, 0.032, 0.024]} />
          <meshStandardMaterial color="#151e2b" metalness={0.6} roughness={0.58} />
        </mesh>
      ))}

      {/* Twin insulated copper refrigerant lines exiting right flank cleanly into floor sleeve */}
      {[0.38, 0.52].map((py, i) => (
        <group key={i} position={[0.68, py * 0.5, -0.14 + i * 0.14]}>
          <mesh position={[0, py * 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.024, 0.024, 0.16, 8]} />
            <meshStandardMaterial color="#9e6240" roughness={0.42} metalness={0.84} />
          </mesh>
          <mesh position={[0.08, py * 0.12, 0]}>
            <cylinderGeometry args={[0.024, 0.024, py + 0.12, 8]} />
            <meshStandardMaterial color="#1c2330" roughness={0.78} metalness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// 4. PARABOLIC SATELLITE DISH (Lathed curved dish + 3-leg LNB tripod boom + gimbal mount)
// ---------------------------------------------------------------------------

export function SatelliteDish({ position, rotation = [0, 0, 0], scale = 1.0 }) {
  const dishGeo = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 10; i += 1) {
      const r = (i / 10) * 0.62
      pts.push(new THREE.Vector2(r, r * r * 0.68))
    }
    const geo = new THREE.LatheGeometry(pts, 20)
    geo.computeVertexNormals()
    return geo
  }, [])

  useEffect(() => () => dishGeo.dispose(), [dishGeo])

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Bolted base mast */}
      <mesh position={[0, 0.34, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.075, 0.68, 8]} />
        <meshStandardMaterial color="#2f3b4f" metalness={0.78} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.32, 0.06, 0.32]} />
        <meshStandardMaterial color="#1d2635" metalness={0.75} roughness={0.5} />
      </mesh>
      {/* Aimed parabolic reflector + LNB tripod feed-horn */}
      <group position={[0, 0.72, 0]} rotation={[0.92, 0, 0]}>
        <mesh geometry={dishGeo} castShadow>
          <meshStandardMaterial color="#9eb0c8" metalness={0.56} roughness={0.42} side={THREE.DoubleSide} />
        </mesh>
        {/* Outer stiffening rim */}
        <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.62, 0.018, 6, 24]} />
          <meshStandardMaterial color="#4f5f78" metalness={0.8} roughness={0.38} />
        </mesh>
        {/* Tripod LNB boom arms */}
        {[0, 1, 2].map((i) => {
          const ang = (i / 3) * Math.PI * 2
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.22, 0.42, Math.sin(ang) * 0.22]}
              rotation={[Math.sin(ang) * 0.42, 0, -Math.cos(ang) * 0.42]}
            >
              <cylinderGeometry args={[0.01, 0.01, 0.56, 5]} />
              <meshStandardMaterial color="#3c4c63" metalness={0.84} roughness={0.35} />
            </mesh>
          )
        })}
        {/* LNB receiver feed-horn head */}
        <mesh position={[0, 0.66, 0]}>
          <cylinderGeometry args={[0.045, 0.032, 0.14, 10]} />
          <meshStandardMaterial color="#d9e2ef" metalness={0.5} roughness={0.38} />
        </mesh>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// 5. TAPERED 4-LEG LATTICE BROADCAST ANTENNA TOWER + SCANNING DISH + BEACON
// ---------------------------------------------------------------------------

export function CommTower({ position = [-8.4, 3.5, -5.8], dishRef, beaconRef, beaconHdr }) {
  const height = 8.6
  const tiers = 5
  return (
    <group position={position}>
      {/* 4 tapered corner steel lattice legs */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => {
        const bx = sx * 0.48
        const bz = sz * 0.48
        const tx = sx * 0.14
        const tz = sz * 0.14
        const mx = (bx + tx) * 0.5
        const mz = (bz + tz) * 0.5
        return (
          <mesh
            key={i}
            position={[mx, height * 0.5, mz]}
            rotation={[Math.atan2(tz - bz, height), 0, -Math.atan2(tx - bx, height)]}
            castShadow
          >
            <cylinderGeometry args={[0.028, 0.044, height, 6]} />
            <meshStandardMaterial color="#3f5069" metalness={0.84} roughness={0.34} />
          </mesh>
        )
      })}
      {/* Horizontal structural collars & whip antennas */}
      {Array.from({ length: tiers }, (_, i) => {
        const t = (i + 1) / tiers
        const y = t * height
        const half = THREE.MathUtils.lerp(0.48, 0.14, t)
        return (
          <mesh key={i} position={[0, y - 0.1, 0]}>
            <boxGeometry args={[half * 2.08, 0.045, half * 2.08]} />
            <meshStandardMaterial color="#35455d" metalness={0.82} roughness={0.38} />
          </mesh>
        )
      })}
      {/* Dual dipole whip antennas */}
      <mesh position={[0.24, height + 0.85, 0.08]}>
        <cylinderGeometry args={[0.008, 0.016, 2.2, 5]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.28} />
      </mesh>
      <mesh position={[-0.22, height + 0.55, -0.1]}>
        <cylinderGeometry args={[0.008, 0.015, 1.5, 5]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.28} />
      </mesh>
      {/* Microwave relay drum pointing toward skyline */}
      <mesh position={[0.26, 5.2, -0.22]} rotation={[Math.PI / 2, 0, 0.25]}>
        <cylinderGeometry args={[0.26, 0.26, 0.18, 12]} />
        <meshStandardMaterial color="#75869e" metalness={0.6} roughness={0.42} />
      </mesh>
      {/* Scanning parabolic satellite dish */}
      <group ref={dishRef} position={[0.52, 3.0, 0.22]}>
        <SatelliteDish position={[0, -0.35, 0]} scale={0.88} />
      </group>
      {/* Top red aviation obstruction beacon */}
      <mesh position={[0, height + 0.18, 0]}>
        <sphereGeometry args={[0.13, 14, 14]} />
        <meshBasicMaterial color={beaconHdr} toneMapped={false} />
      </mesh>
      <pointLight ref={beaconRef} position={[0, height + 0.22, 0]} color="#ff4630" intensity={1.8} distance={14} decay={2} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// 6. WARNING SIGNS, MAINTENANCE LADDER, & VENTILATION EXHAUST STACK
// ---------------------------------------------------------------------------

export function WarningSign({ position, rotation = [0, 0, 0], size = [0.68, 0.42], title, subtitle, accent }) {
  const tex = useMemo(() => createWarningSignTexture(title, subtitle, accent), [title, subtitle, accent])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, -0.016]} castShadow>
        <boxGeometry args={[size[0] + 0.04, size[1] + 0.04, 0.025]} />
        <meshStandardMaterial color="#252f3f" roughness={0.5} metalness={0.78} />
      </mesh>
      <mesh>
        <planeGeometry args={size} />
        <meshStandardMaterial map={tex} roughness={0.52} metalness={0.22} />
      </mesh>
    </group>
  )
}

export function MaintenanceLadder({ position, rotation = [0, 0, 0], height = 3.6 }) {
  const rungCount = Math.floor(height / 0.36)
  return (
    <group position={position} rotation={rotation}>
      {[-0.22, 0.22].map((lx) => (
        <mesh key={lx} position={[lx, height * 0.5, 0]} castShadow>
          <boxGeometry args={[0.04, height, 0.045]} />
          <meshStandardMaterial color="#4b5c75" metalness={0.82} roughness={0.36} />
        </mesh>
      ))}
      {Array.from({ length: rungCount }, (_, i) => (
        <mesh key={i} position={[0, 0.26 + i * 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.014, 0.014, 0.44, 6]} />
          <meshStandardMaterial color="#6e7f98" metalness={0.84} roughness={0.34} />
        </mesh>
      ))}
      {/* Stand-off wall brackets */}
      {[0.6, height * 0.55, height - 0.35].map((by) => (
        <group key={by}>
          <mesh position={[-0.22, by, -0.1]}><boxGeometry args={[0.04, 0.04, 0.2]} /><meshStandardMaterial color="#2a3546" metalness={0.8} /></mesh>
          <mesh position={[0.22, by, -0.1]}><boxGeometry args={[0.04, 0.04, 0.2]} /><meshStandardMaterial color="#2a3546" metalness={0.8} /></mesh>
        </group>
      ))}
    </group>
  )
}

export function VentilationStack({ position, metalMaps }) {
  return (
    <group position={position}>
      {/* Bolted base flange plate */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.44, 0.08, 16]} />
        <meshStandardMaterial color="#273142" roughness={0.62} metalness={0.78} />
      </mesh>
      {/* Heavy vertical exhaust duct */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.28, 1.0, 16]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.68}
        />
      </mesh>
      {/* Mid stiffening band */}
      <mesh position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.27, 0.018, 6, 18]} />
        <meshStandardMaterial color="#3c4b63" metalness={0.82} roughness={0.36} />
      </mesh>
      {/* Storm louver neck & spun aluminum mushroom cowl hood */}
      <mesh position={[0, 1.12, 0]}>
        <cylinderGeometry args={[0.31, 0.25, 0.14, 16]} />
        <meshStandardMaterial color="#18202c" roughness={0.55} metalness={0.8} />
      </mesh>
      <mesh position={[0, 1.24, 0]} castShadow>
        <coneGeometry args={[0.46, 0.24, 18]} />
        <meshStandardMaterial color="#586880" roughness={0.38} metalness={0.8} />
      </mesh>
    </group>
  )
}

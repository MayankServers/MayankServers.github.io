import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { puddleRippleVertexShader, puddleRippleFragmentShader } from './shaders/puddleRippleShader.js'
import { bannerVertexShader, bannerFragmentShader } from './shaders/bannerShader.js'
import {
  hologramVertexShader,
  hologramFragmentShader,
  hologramFaceFragmentShader,
} from './shaders/hologramShader.js'
import {
  createTarGravelMaps,
  createPuddleRippleNormalMap,
  createWallPanelMaps,
  createRustedMetalMaps,
  createVendingDisplayTexture,
  createHoloSignTexture,
  disposeMapSet,
} from './textures.js'

function buildCableGeo(spans, segments = 12, radius = 0.018) {
  const positions = []
  const indices = []
  let vOff = 0
  const radSegs = 4
  spans.forEach(([p0, p1, sag]) => {
    const a = new THREE.Vector3(...p0)
    const b = new THREE.Vector3(...p1)
    const dir = new THREE.Vector3().subVectors(b, a).normalize()
    const sideA = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize()
    const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize()
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments
      const pt = new THREE.Vector3().lerpVectors(a, b, t)
      pt.y -= 4 * sag * t * (1 - t)
      for (let j = 0; j < radSegs; j += 1) {
        const ang = (j / radSegs) * Math.PI * 2
        positions.push(
          pt.x + sideA.x * Math.cos(ang) * radius + sideB.x * Math.sin(ang) * radius,
          pt.y + sideA.y * Math.cos(ang) * radius + sideB.y * Math.sin(ang) * radius,
          pt.z + sideA.z * Math.cos(ang) * radius + sideB.z * Math.sin(ang) * radius
        )
      }
    }
    for (let i = 0; i < segments; i += 1) {
      const rA = vOff + i * radSegs
      const rB = vOff + (i + 1) * radSegs
      for (let j = 0; j < radSegs; j += 1) {
        const nj = (j + 1) % radSegs
        indices.push(rA + j, rB + j, rA + nj, rA + nj, rB + j, rB + nj)
      }
    }
    vOff += (segments + 1) * radSegs
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function AcUnit({ position, rotation = [0, 0, 0], metalMaps }) {
  const fanRef = useRef()
  useFrame((_, delta) => {
    if (fanRef.current) fanRef.current.rotation.z += Math.min(delta, 0.05) * 3.8
  })
  return (
    <group position={position} rotation={rotation}>
      {[[-0.5, -0.26], [0.5, -0.26], [-0.5, 0.26], [0.5, 0.26]].map(([fx, fz], i) => (
        <mesh key={i} position={[fx, 0.05, fz]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 0.1, 0.14]} />
          <meshStandardMaterial color="#0f141c" roughness={0.94} />
        </mesh>
      ))}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.22, 0.92, 0.72]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          normalScale={[0.6, 0.6]}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.58}
        />
      </mesh>
      <mesh position={[0, 1.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.28, 0.06, 0.78]} />
        <meshStandardMaterial color="#18212e" roughness={0.62} metalness={0.62} />
      </mesh>
      <mesh position={[-0.2, 0.56, 0.365]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.04, 24]} />
        <meshStandardMaterial color="#0a0f17" roughness={0.92} />
      </mesh>
      <mesh position={[-0.2, 0.56, 0.395]}>
        <torusGeometry args={[0.31, 0.016, 8, 28]} />
        <meshStandardMaterial color="#46566e" metalness={0.78} roughness={0.34} />
      </mesh>
      <group ref={fanRef} position={[-0.2, 0.56, 0.382]}>
        <mesh>
          <boxGeometry args={[0.52, 0.075, 0.018]} />
          <meshStandardMaterial color="#3c4d66" metalness={0.72} roughness={0.36} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.52, 0.075, 0.018]} />
          <meshStandardMaterial color="#3c4d66" metalness={0.72} roughness={0.36} />
        </mesh>
      </group>
      {[0.28, 0.4, 0.52, 0.64, 0.76, 0.86].map((y) => (
        <mesh key={y} position={[0.35, y, 0.365]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.36, 0.032, 0.024]} />
          <meshStandardMaterial color="#141c28" metalness={0.55} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

function StreetLamp({ position, color = '#ffd180', intensity = 7.5 }) {
  const glowColor = useMemo(() => new THREE.Color(color).multiplyScalar(1.22), [color])
  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.22, 0.28, 10]} />
        <meshStandardMaterial color="#1e2734" roughness={0.72} metalness={0.55} />
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.068, 3.8, 8]} />
        <meshStandardMaterial color="#2a3547" roughness={0.48} metalness={0.78} />
      </mesh>
      <mesh position={[0, 3.85, 0.34]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.04, 0.78, 8]} />
        <meshStandardMaterial color="#2a3547" roughness={0.48} metalness={0.78} />
      </mesh>
      <mesh position={[0, 3.74, 0.66]}>
        <boxGeometry args={[0.36, 0.08, 0.22]} />
        <meshStandardMaterial color="#18202c" roughness={0.5} metalness={0.8} />
      </mesh>
      <mesh position={[0, 3.68, 0.66]}>
        <boxGeometry args={[0.28, 0.035, 0.14]} />
        <meshBasicMaterial color={glowColor} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 3.55, 0.7]} color={color} intensity={intensity} distance={11} decay={2} />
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
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.028, 0.034, 2.7, 8]} />
        <meshStandardMaterial color="#3c4c63" metalness={0.78} roughness={0.32} />
      </mesh>
      <mesh position={[0.26, 2.55, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.58, 8]} />
        <meshStandardMaterial color="#3c4c63" metalness={0.78} roughness={0.32} />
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

function DrainageGrate({ position, rotation = [0, 0, 0], size = [1.45, 0.34] }) {
  const [w, d] = size
  const barCount = Math.max(8, Math.round(w * 11))
  return (
    <group position={position} rotation={rotation}>
      {/* Recessed dark wet trench trough */}
      <mesh position={[0, 0.006, 0]} receiveShadow>
        <boxGeometry args={[w - 0.04, 0.012, d - 0.04]} />
        <meshStandardMaterial color="#05080e" roughness={0.28} metalness={0.4} />
      </mesh>
      {/* Heavy cast-iron perimeter curb frame */}
      {[
        [0, d / 2 - 0.022, w, 0.044],
        [0, -d / 2 + 0.022, w, 0.044],
      ].map(([x, z, bw, bd], idx) => (
        <mesh key={`fb-${idx}`} position={[x, 0.016, z]} castShadow receiveShadow>
          <boxGeometry args={[bw, 0.022, bd]} />
          <meshStandardMaterial color="#253040" roughness={0.56} metalness={0.78} />
        </mesh>
      ))}
      {[
        [-w / 2 + 0.022, 0, 0.044, d - 0.088],
        [w / 2 - 0.022, 0, 0.044, d - 0.088],
      ].map(([x, z, bw, bd], idx) => (
        <mesh key={`fs-${idx}`} position={[x, 0.016, z]} castShadow receiveShadow>
          <boxGeometry args={[bw, 0.022, bd]} />
          <meshStandardMaterial color="#253040" roughness={0.56} metalness={0.78} />
        </mesh>
      ))}
      {/* Slotted cast-iron grate bars */}
      {Array.from({ length: barCount }, (_, i) => {
        const bx = -w * 0.45 + (i / (barCount - 1)) * w * 0.90
        return (
          <mesh key={i} position={[bx, 0.018, 0]} receiveShadow>
            <boxGeometry args={[0.024, 0.018, d - 0.07]} />
            <meshStandardMaterial color="#323f52" roughness={0.42} metalness={0.86} />
          </mesh>
        )
      })}
      {/* Center tie spine */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[w - 0.06, 0.012, 0.026]} />
        <meshStandardMaterial color="#253040" roughness={0.46} metalness={0.82} />
      </mesh>
    </group>
  )
}

function MetalAccessHatch({ position, rotation = [0, 0, 0], size = [1.45, 1.05], metalMaps }) {
  const [w, d] = size
  return (
    <group position={position} rotation={rotation}>
      {/* Rusted steel perimeter curb collar */}
      <mesh position={[0, 0.016, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.12, 0.03, d + 0.12]} />
        <meshStandardMaterial color="#352620" roughness={0.78} metalness={0.52} />
      </mesh>
      {/* Brushed weathered metal hatch lid */}
      <mesh position={[0, 0.028, 0]} receiveShadow>
        <boxGeometry args={[w, 0.022, d]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.76}
          color="#637082"
        />
      </mesh>
      {/* Recessed central lid split seam */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.022, 0.008, d - 0.04]} />
        <meshStandardMaterial color="#10151d" roughness={0.9} metalness={0.2} />
      </mesh>
      {/* Corner hex anchor bolts */}
      {[
        [-w * 0.44, -d * 0.42],
        [w * 0.44, -d * 0.42],
        [-w * 0.44, d * 0.42],
        [w * 0.44, d * 0.42],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.044, bz]}>
          <cylinderGeometry args={[0.024, 0.024, 0.018, 6]} />
          <meshStandardMaterial color="#4c586b" roughness={0.42} metalness={0.86} />
        </mesh>
      ))}
      {/* Recessed steel lift handle bar */}
      <mesh position={[w * 0.18, 0.046, 0]}>
        <boxGeometry args={[0.032, 0.016, 0.16]} />
        <meshStandardMaterial color="#8795aa" roughness={0.34} metalness={0.88} />
      </mesh>
    </group>
  )
}

function FloorCable({ points, radius = 0.042, color = '#131924', clampColor = '#3f4f66' }) {
  const { tubeGeo, clamps } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const geo = new THREE.TubeGeometry(curve, 36, radius, 10, false)
    const clampList = [0.22, 0.5, 0.78].map((t) => {
      const pt = curve.getPointAt(t)
      const tan = curve.getTangentAt(t)
      return { pos: [pt.x, pt.y, pt.z], rotY: Math.atan2(tan.x, tan.z) }
    })
    return { tubeGeo: geo, clamps: clampList }
  }, [points, radius])

  useEffect(() => () => tubeGeo.dispose(), [tubeGeo])

  return (
    <group>
      <mesh geometry={tubeGeo} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.42} metalness={0.28} />
      </mesh>
      {clamps.map((c, idx) => (
        <mesh key={idx} position={c.pos} rotation={[0, c.rotY, 0]} castShadow>
          <boxGeometry args={[radius * 2.8, radius * 2.1, 0.08]} />
          <meshStandardMaterial color={clampColor} roughness={0.46} metalness={0.76} />
        </mesh>
      ))}
    </group>
  )
}

function HoloSign({
  position,
  rotation = [0, 0, 0],
  size = [3.4, 1.65],
  title,
  subtitle,
  color = '#101c30',
  accent = '#ff7a59',
  secondary = '#67d5ff',
  phase = 0,
  legDrop = 2.6,
  rearBrace = true,
}) {
  const [w, h] = size
  const frameT = 0.095
  const frameD = 0.18

  const tex = useMemo(
    () => createHoloSignTexture(title, subtitle, accent, secondary),
    [title, subtitle, accent, secondary]
  )
  useEffect(() => () => tex.dispose(), [tex])

  const backUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
      uOpacity: { value: 0.28 },
      uPhase: { value: phase },
    }),
    [color, accent, phase]
  )

  const faceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMap: { value: tex },
      uAccent: { value: new THREE.Color(accent) },
      uPhase: { value: phase },
    }),
    [tex, accent, phase]
  )

  const lampGlow = useMemo(() => new THREE.Color(accent).multiplyScalar(1.25), [accent])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    backUniforms.uTime.value = t
    faceUniforms.uTime.value = t
  })

  const legXs = [-w * 0.36, w * 0.36]

  return (
    <group position={position} rotation={rotation}>
      {/* Recessed physical steel billboard cabinet */}
      <mesh position={[0, 0, -0.11]} castShadow receiveShadow>
        <boxGeometry args={[w + frameT * 1.4, h + frameT * 1.4, 0.12]} />
        <meshStandardMaterial color="#161f2d" metalness={0.78} roughness={0.44} />
      </mesh>

      {/* Perimeter brushed-steel billboard frame */}
      <mesh position={[0, h / 2 + frameT / 2, -0.02]} castShadow>
        <boxGeometry args={[w + frameT * 2, frameT, frameD]} />
        <meshStandardMaterial color="#2a3648" metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[0, -h / 2 - frameT / 2, -0.02]} castShadow>
        <boxGeometry args={[w + frameT * 2, frameT, frameD]} />
        <meshStandardMaterial color="#2a3648" metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[-w / 2 - frameT / 2, 0, -0.02]} castShadow>
        <boxGeometry args={[frameT, h, frameD]} />
        <meshStandardMaterial color="#2a3648" metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[w / 2 + frameT / 2, 0, -0.02]} castShadow>
        <boxGeometry args={[frameT, h, frameD]} />
        <meshStandardMaterial color="#2a3648" metalness={0.82} roughness={0.34} />
      </mesh>

      {/* Machined corner gusset brackets */}
      {[
        [-w / 2 - frameT * 0.45, h / 2 + frameT * 0.45],
        [w / 2 + frameT * 0.45, h / 2 + frameT * 0.45],
        [-w / 2 - frameT * 0.45, -h / 2 - frameT * 0.45],
        [w / 2 + frameT * 0.45, -h / 2 - frameT * 0.45],
      ].map(([cx, cy], idx) => (
        <mesh key={idx} position={[cx, cy, 0.05]}>
          <boxGeometry args={[0.16, 0.16, 0.08]} />
          <meshStandardMaterial color="#3c4b62" metalness={0.86} roughness={0.28} />
        </mesh>
      ))}

      {/* Top overhanging industrial billboard light bar & brackets */}
      {[-w * 0.28, 0, w * 0.28].map((lx, idx) => (
        <group key={idx} position={[lx, h / 2 + frameT + 0.02, 0.14]}>
          <mesh position={[0, 0, -0.08]} castShadow>
            <boxGeometry args={[0.04, 0.04, 0.22]} />
            <meshStandardMaterial color="#2c3a4f" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[0, -0.02, 0.03]}>
            <boxGeometry args={[0.26, 0.045, 0.1]} />
            <meshStandardMaterial color="#1b2433" metalness={0.8} roughness={0.36} />
          </mesh>
          <mesh position={[0, -0.045, 0.03]}>
            <boxGeometry args={[0.2, 0.015, 0.05]} />
            <meshBasicMaterial color={lampGlow} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Vertical mounting stanchions dropping cleanly onto the deck/parapet */}
      {legXs.map((lx, idx) => (
        <group key={idx}>
          <mesh position={[lx, -h / 2 - legDrop / 2, -0.08]} castShadow>
            <boxGeometry args={[0.11, legDrop, 0.11]} />
            <meshStandardMaterial color="#273345" metalness={0.82} roughness={0.38} />
          </mesh>
          {/* Base flange plate */}
          <mesh position={[lx, -h / 2 - legDrop + 0.03, -0.08]} receiveShadow>
            <boxGeometry args={[0.28, 0.06, 0.28]} />
            <meshStandardMaterial color="#1d2736" metalness={0.8} roughness={0.44} />
          </mesh>
          {/* Rear angled structural brace strut attaching to adjacent parapet/roof structure */}
          {rearBrace && (
            <mesh position={[lx, -h / 2 - legDrop * 0.42, -0.46]} rotation={[0.58, 0, 0]} castShadow>
              <boxGeometry args={[0.065, legDrop * 0.92, 0.065]} />
              <meshStandardMaterial color="#222e40" metalness={0.78} roughness={0.42} />
            </mesh>
          )}
        </group>
      ))}

      {/* Horizontal steel cross-truss linking the two mounting stanchions */}
      <mesh position={[0, -h / 2 - 0.55, -0.08]}>
        <boxGeometry args={[w * 0.72, 0.075, 0.075]} />
        <meshStandardMaterial color="#2d3b50" metalness={0.8} roughness={0.36} />
      </mesh>
      <mesh position={[0, -h / 2 - 0.98, -0.08]} rotation={[0, 0, 0.34]}>
        <boxGeometry args={[w * 0.74, 0.045, 0.045]} />
        <meshStandardMaterial color="#253143" metalness={0.78} roughness={0.4} />
      </mesh>

      {/* Holographic backing glow panel */}
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[w, h]} />
        <shaderMaterial
          vertexShader={hologramVertexShader}
          fragmentShader={hologramFragmentShader}
          uniforms={backUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Custom scanline + micro-flicker + chromatic edge holographic face */}
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[w * 0.96, h * 0.94]} />
        <shaderMaterial
          vertexShader={hologramVertexShader}
          fragmentShader={hologramFaceFragmentShader}
          uniforms={faceUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

export default function RooftopEnvironment({ quality = 'high', weather, lightningRef, onInspectVending }) {
  const concreteMaps = useMemo(() => createTarGravelMaps(), [])
  const rippleDistortTex = useMemo(() => createPuddleRippleNormalMap(), [])
  const wallMaps = useMemo(() => createWallPanelMaps(), [])
  const metalMaps = useMemo(() => createRustedMetalMaps(), [])
  const vendingTex = useMemo(() => createVendingDisplayTexture(), [])

  const isHigh = quality === 'high'

  // Restrained HDR emissive colors so UnrealBloomPass (threshold 1.08) keeps lights & cans crisp
  const kioskDoorHdr = useMemo(() => new THREE.Color('#ffd180').multiplyScalar(1.22), [])
  const bulbHdr = useMemo(() => new THREE.Color('#ffe8bd').multiplyScalar(1.45), [])
  const neonCoralBase = useMemo(() => new THREE.Color('#ff6e4d').multiplyScalar(1.38), [])
  const neonCyanBase = useMemo(() => new THREE.Color('#5cd2ff').multiplyScalar(1.35), [])
  const beaconHdr = useMemo(() => new THREE.Color('#ff3e28').multiplyScalar(1.95), [])
  const railStripHdr = useMemo(() => new THREE.Color('#ff885e').multiplyScalar(1.22), [])

  const localCableGeo = useMemo(
    () =>
      buildCableGeo([
        [[-8.4, 7.6, -5.8], [-4.2, 3.85, -10.0], 0.42],
        [[-4.2, 3.85, -10.0], [4.6, 3.85, -10.0], 0.55],
        [[4.6, 3.85, -10.0], [10.4, 4.9, -8.4], 0.36],
      ]),
    []
  )
  useEffect(() => () => localCableGeo.dispose(), [localCableGeo])

  // Thick insulated floor cable runs connecting HVAC units to the vending machine & kiosk
  const floorCableRuns = useMemo(
    () => [
      {
        radius: 0.048,
        color: '#121822',
        clampColor: '#43536b',
        points: [
          [4.95, 0.08, -3.2],
          [5.45, 0.048, -3.85],
          [6.1, 0.048, -4.55],
          [6.65, 0.048, -5.35],
          [7.15, 0.08, -5.85],
        ],
      },
      {
        radius: 0.032,
        color: '#1d2534',
        clampColor: '#5c4b3d',
        points: [
          [4.8, 0.065, -3.35],
          [5.22, 0.032, -4.15],
          [5.9, 0.032, -4.85],
          [6.45, 0.032, -5.58],
          [7.0, 0.065, -6.02],
        ],
      },
      {
        radius: 0.04,
        color: '#111720',
        clampColor: '#3f5066',
        points: [
          [5.95, 0.075, -8.5],
          [6.4, 0.04, -7.85],
          [6.95, 0.04, -7.2],
          [7.28, 0.075, -6.65],
        ],
      },
      {
        radius: 0.042,
        color: '#121822',
        clampColor: '#3f5066',
        points: [
          [-5.65, 0.08, -4.3],
          [-5.3, 0.042, -3.6],
          [-5.15, 0.042, -2.9],
          [-4.95, 0.075, -2.55],
        ],
      },
    ],
    []
  )

  const rippleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0.28 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uOnlyRings: { value: isHigh ? 1.0 : 0.0 },
      uPuddleMask: { value: concreteMaps.puddleMask },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [concreteMaps]
  )
  const beaconRef = useRef()
  const dishRef = useRef()
  const vendLightRef = useRef()
  const vendStripLeftRef = useRef()
  const vendStripRightRef = useRef()
  const vendScreenMatRef = useRef()
  const windRef = useRef(0.25)

  useEffect(() => {
    rippleUniforms.uOnlyRings.value = isHigh ? 1.0 : 0.0
  }, [isHigh, rippleUniforms])

  const contactTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
    g.addColorStop(0, 'rgba(4,6,12,0.88)')
    g.addColorStop(0.55, 'rgba(5,7,14,0.42)')
    g.addColorStop(1, 'rgba(5,7,14,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  useEffect(() => {
    return () => {
      disposeMapSet(concreteMaps)
      rippleDistortTex.dispose()
      disposeMapSet(wallMaps)
      disposeMapSet(metalMaps)
      vendingTex.dispose()
      contactTex.dispose()
    }
  }, [concreteMaps, rippleDistortTex, wallMaps, metalMaps, vendingTex, contactTex])

  const targetRipple = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.72 : 0.28
  windRef.current = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.45 : 0.22

  useFrame((state) => {
    const t = state.clock.elapsedTime
    rippleUniforms.uTime.value = t
    rippleUniforms.uIntensity.value = THREE.MathUtils.lerp(rippleUniforms.uIntensity.value, targetRipple, 0.04)
    rippleUniforms.uStorm.value = THREE.MathUtils.lerp(rippleUniforms.uStorm.value, weather === 'storm' ? 1.0 : 0.0, 0.04)
    rippleUniforms.uDrizzle.value = THREE.MathUtils.lerp(rippleUniforms.uDrizzle.value, weather === 'drizzle' ? 1.0 : 0.0, 0.04)
    rippleUniforms.uLightning.value = lightningRef?.current || 0

    // Gently scroll puddle distortion map so reflected neons, signs & clouds ripple organically
    const drift = weather === 'storm' ? 0.042 : weather === 'drizzle' ? 0.024 : 0.012
    rippleDistortTex.offset.set(t * drift, t * drift * 0.63)

    if (beaconRef.current) {
      beaconRef.current.intensity = 0.5 + Math.pow(Math.max(0, Math.sin(t * 1.45)), 3) * 2.1
    }
    if (dishRef.current) {
      dishRef.current.rotation.y = 0.7 + Math.sin(t * 0.28) * 0.55
    }

    // Subtle, occasional cyberpunk neon ballast flicker on the vending machine
    const cycle = t % 9.5
    let flick = 1.0
    if (cycle > 8.15 && cycle < 8.42) {
      flick = 0.62 + 0.38 * Math.abs(Math.sin(t * 68.0))
    } else if (cycle > 3.6 && cycle < 3.69) {
      flick = 0.78
    } else {
      flick = 0.96 + 0.04 * Math.sin(t * 2.3)
    }

    if (vendLightRef.current) {
      vendLightRef.current.intensity = 5.4 * flick
    }
    if (vendStripLeftRef.current) {
      vendStripLeftRef.current.color.copy(neonCoralBase).multiplyScalar(flick)
    }
    if (vendStripRightRef.current) {
      vendStripRightRef.current.color.copy(neonCyanBase).multiplyScalar(0.94 + 0.06 * Math.sin(t * 1.9))
    }
    if (vendScreenMatRef.current) {
      vendScreenMatRef.current.emissiveIntensity = 0.62 * (0.94 + 0.06 * flick)
    }
  })

  return (
    <group>
      {/* Layer 1: Non-repeating matte weathered industrial rooftop PBR deck (ZERO mirror sheen on dry zones) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[46, 26]} />
        <meshStandardMaterial
          map={concreteMaps.map}
          normalMap={concreteMaps.normalMap}
          normalScale={[1.35, 1.35]}
          roughnessMap={concreteMaps.roughnessMap}
          aoMap={concreteMaps.aoMap}
          aoMapIntensity={1.0}
          roughness={1.0}
          metalness={0.07}
          envMapIntensity={0.68}
        />
      </mesh>

      {/* Layer 2 (High tier only): REAL planar scene reflections STRICTLY inside the 7 irregular rain puddles */}
      {isHigh && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, -2]}>
          <planeGeometry args={[46, 26]} />
          <MeshReflectorMaterial
            key="puddle-refl-high"
            resolution={384}
            blur={[110, 36]}
            mixBlur={0.34}
            mixStrength={2.25}
            mixContrast={1.08}
            mirror={0.78}
            depthScale={0.06}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.5}
            color="#1d283b"
            alphaMap={concreteMaps.puddleMask}
            distortionMap={rippleDistortTex}
            distortion={weather === 'storm' ? 0.54 : weather === 'drizzle' ? 0.30 : 0.14}
            normalMap={rippleDistortTex}
            normalScale={[0.06, 0.06]}
            roughness={0.05}
            metalness={0.14}
            transparent
            opacity={0.82}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Layer 3: High tier -> raindrop rings only; Med tier -> fast single-pass Fresnel distorted neon/sky puddle reflections */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, -2]}>
        <planeGeometry args={[46, 26]} />
        <shaderMaterial
          vertexShader={puddleRippleVertexShader}
          fragmentShader={puddleRippleFragmentShader}
          uniforms={rippleUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Soft radial contact AO shadows anchoring every heavy rooftop prop physically to the deck */}
      {[
        [-7.8, -5.2, 7.6, 7.2, 0.78],   // access kiosk
        [7.4, -6.2, 3.3, 2.9, 0.82],    // vending machine
        [10.4, -8.4, 4.4, 4.4, 0.74],   // water tank
        [-5.2, -2.5, 2.7, 1.9, 0.80],   // AC units
        [-3.6, -2.8, 2.7, 1.9, 0.80],
        [4.6, -3.1, 2.7, 1.9, 0.80],
        [5.6, -8.8, 2.7, 1.9, 0.80],
        [3.3, -7.6, 1.7, 1.4, 0.76],    // junction cabinet
        [-2.2, -1.8, 2.2, 1.8, 0.45],   // metal access hatch grime halo
        [1.6, -6.2, 2.1, 1.7, 0.45],
      ].map(([cx, cz, w, d, op], i) => (
        <mesh key={`ao-${i}`} position={[cx, 0.004, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w, d]} />
          <meshBasicMaterial map={contactTex} transparent opacity={op} depthWrite={false} />
        </mesh>
      ))}

      {/* Bolted weathered industrial steel access hatches */}
      <MetalAccessHatch position={[-2.2, 0, -1.8]} rotation={[0, 0.04, 0]} size={[1.45, 1.05]} metalMaps={metalMaps} />
      <MetalAccessHatch position={[1.6, 0, -6.2]} rotation={[0, -0.06, 0]} size={[1.38, 0.98]} metalMaps={metalMaps} />

      {/* Steel diamond-plate maintenance walkway connecting the access kiosk to rooftop machinery */}
      <group position={[-1.4, 0.025, -4.4]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[6.8, 0.04, 1.35]} />
          <meshStandardMaterial
            map={metalMaps.map}
            normalMap={metalMaps.normalMap}
            roughnessMap={metalMaps.roughnessMap}
            roughness={1.0}
            metalness={0.68}
            color="#5a677a"
          />
        </mesh>
        {[-3.0, -1.5, 0, 1.5, 3.0].map((px) => (
          <mesh key={px} position={[px, 0.022, 0]}>
            <boxGeometry args={[0.04, 0.014, 1.32]} />
            <meshStandardMaterial color="#18202c" roughness={0.45} metalness={0.8} />
          </mesh>
        ))}
        {/* Subtle yellow-amber weathered safety edge strips */}
        <mesh position={[0, 0.023, 0.63]}>
          <boxGeometry args={[6.76, 0.012, 0.055]} />
          <meshStandardMaterial color="#a87c32" roughness={0.78} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.023, -0.63]}>
          <boxGeometry args={[6.76, 0.012, 0.055]} />
          <meshStandardMaterial color="#a87c32" roughness={0.78} metalness={0.18} />
        </mesh>
      </group>

      {/* Industrial electrical junction cabinet mounted on a low concrete curbing plinth */}
      <group position={[3.3, 0, -7.6]} rotation={[0, 0.25, 0]}>
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.82, 0.08, 0.62]} />
          <meshStandardMaterial color="#2c3340" roughness={0.92} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.62, 1.36, 0.42]} />
          <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.72} />
        </mesh>
        <mesh position={[0, 0.96, 0.22]}>
          <boxGeometry args={[0.42, 0.46, 0.025]} />
          <meshStandardMaterial color="#1e2736" roughness={0.48} metalness={0.78} />
        </mesh>
        <mesh position={[0.14, 1.09, 0.238]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial color={[0.45, 1.4, 1.8]} toneMapped={false} />
        </mesh>
        <mesh position={[0.06, 1.09, 0.238]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial color={[1.6, 0.85, 0.35]} toneMapped={false} />
        </mesh>
      </group>

      {/* Recessed linear industrial drainage trench channels linked to wet stain & puddle zones */}
      <DrainageGrate position={[1.6, 0, -3.42]} rotation={[0, 0.04, 0]} size={[1.95, 0.34]} />
      <DrainageGrate position={[5.6, 0, -5.2]} rotation={[0, -0.35, 0]} size={[1.55, 0.32]} />
      <DrainageGrate position={[-1.5, 0, -7.85]} rotation={[0, 0, 0]} size={[1.95, 0.34]} />

      {/* Thick insulated cables snaking from HVAC units to vending machine & kiosk */}
      {floorCableRuns.map((run, idx) => (
        <FloorCable key={idx} {...run} />
      ))}

      {/* Weathered brutalist precast parapet walls */}
      <mesh position={[0, 0.36, -10.8]} castShadow receiveShadow>
        <boxGeometry args={[46.4, 0.72, 0.56]} />
        <meshStandardMaterial
          map={wallMaps.map}
          normalMap={wallMaps.normalMap}
          normalScale={[0.7, 0.7]}
          roughnessMap={wallMaps.roughnessMap}
          roughness={1.0}
          metalness={0.18}
        />
      </mesh>
      <mesh position={[0, 0.74, -10.8]} castShadow receiveShadow>
        <boxGeometry args={[46.6, 0.08, 0.66]} />
        <meshStandardMaterial
          map={metalMaps.map}
          normalMap={metalMaps.normalMap}
          roughnessMap={metalMaps.roughnessMap}
          roughness={1.0}
          metalness={0.55}
        />
      </mesh>
      <mesh position={[-22.9, 0.36, -2]} receiveShadow>
        <boxGeometry args={[0.56, 0.72, 26]} />
        <meshStandardMaterial map={wallMaps.map} normalMap={wallMaps.normalMap} roughnessMap={wallMaps.roughnessMap} roughness={1.0} />
      </mesh>
      <mesh position={[22.9, 0.36, -2]} receiveShadow>
        <boxGeometry args={[0.56, 0.72, 26]} />
        <meshStandardMaterial map={wallMaps.map} normalMap={wallMaps.normalMap} roughnessMap={wallMaps.roughnessMap} roughness={1.0} />
      </mesh>

      {/* Industrial safety railing along the rooftop edge: top/mid tubular rails, kick plate, bolted stanchions */}
      {[1.12, 1.54].map((y) => (
        <mesh key={y} position={[0, y, -10.8]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, 45.6, 8]} />
          <meshStandardMaterial color="#4b5c75" metalness={0.85} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.86, -10.72]} castShadow>
        <boxGeometry args={[45.6, 0.12, 0.03]} />
        <meshStandardMaterial color="#2a3546" metalness={0.76} roughness={0.42} />
      </mesh>
      {Array.from({ length: 23 }, (_, i) => -22 + i * 2).map((x) => (
        <group key={x} position={[x, 0.78, -10.8]}>
          <mesh position={[0, 0.02, 0]} receiveShadow>
            <boxGeometry args={[0.16, 0.04, 0.16]} />
            <meshStandardMaterial color="#202a38" metalness={0.8} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.06, 0.8, 0.06]} />
            <meshStandardMaterial color="#3c4b62" metalness={0.82} roughness={0.34} />
          </mesh>
        </group>
      ))}

      {/* Motivated industrial gooseneck streetlamps casting warm & cool pools onto wet rooftop */}
      <StreetLamp position={[-4.2, 0.72, -10.0]} color="#ffd180" intensity={8.5} />
      <StreetLamp position={[4.6, 0.72, -10.0]} color="#67d5ff" intensity={6.8} />

      {/* Rooftop access kiosk */}
      <group position={[-7.8, 0, -5.2]}>
        <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 3.5, 4.1]} />
          <meshStandardMaterial
            map={wallMaps.map}
            normalMap={wallMaps.normalMap}
            normalScale={[0.75, 0.75]}
            roughnessMap={wallMaps.roughnessMap}
            roughness={1.0}
            metalness={0.2}
          />
        </mesh>
        <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.75, 0.24, 4.45]} />
          <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.58} />
        </mesh>
        <mesh position={[2.22, 1.25, 0.3]}>
          <boxGeometry args={[0.06, 2.38, 1.4]} />
          <meshBasicMaterial color={kioskDoorHdr} toneMapped={false} />
        </mesh>
        <mesh position={[2.68, 2.55, 0.3]} rotation={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[1.08, 0.08, 1.96]} />
          <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.68} />
        </mesh>
        {[-0.55, 0, 0.55].map((z) => (
          <mesh key={z} position={[2.92, 2.42, 0.3 + z]}>
            <sphereGeometry args={[0.048, 10, 10]} />
            <meshBasicMaterial color={bulbHdr} toneMapped={false} />
          </mesh>
        ))}
        <pointLight position={[3.05, 1.85, 0.3]} color="#ffd180" intensity={12} distance={11} decay={2} />
      </group>

      {/* Richly detailed 3D Neo Delhi 2099 interactive vending machine */}
      <group
        position={[7.4, 0, -6.2]}
        rotation={[0, -0.45, 0]}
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
        {/* Bolted concrete plinth pad */}
        <mesh position={[0, 0.035, 0]} receiveShadow>
          <boxGeometry args={[1.86, 0.07, 1.34]} />
          <meshStandardMaterial color="#181f2c" roughness={0.88} metalness={0.14} />
        </mesh>
        {/* Main steel cabinet body */}
        <mesh position={[0, 1.21, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.55, 2.34, 1.04]} />
          <meshStandardMaterial
            map={metalMaps.map}
            normalMap={metalMaps.normalMap}
            roughnessMap={metalMaps.roughnessMap}
            roughness={1.0}
            metalness={0.72}
          />
        </mesh>
        {/* Recessed dark steel side louver vents */}
        {[0.55, 0.68, 0.81, 0.94, 1.07].map((ly) => (
          <mesh key={ly} position={[-0.785, ly, -0.05]} rotation={[0, 0, 0.25]}>
            <boxGeometry args={[0.03, 0.05, 0.56]} />
            <meshStandardMaterial color="#131924" roughness={0.55} metalness={0.78} />
          </mesh>
        ))}
        {/* Side power conduit junction box feeding floor cables */}
        <mesh position={[-0.84, 0.26, 0.22]} castShadow>
          <boxGeometry args={[0.16, 0.34, 0.24]} />
          <meshStandardMaterial color="#273244" roughness={0.48} metalness={0.78} />
        </mesh>
        {/* Protective extruded rain hood with downward LED drip edge */}
        <mesh position={[0, 2.41, 0.14]} castShadow>
          <boxGeometry args={[1.74, 0.08, 1.34]} />
          <meshStandardMaterial color="#1d2534" roughness={0.42} metalness={0.82} />
        </mesh>
        <mesh position={[0, 2.355, 0.62]}>
          <boxGeometry args={[1.38, 0.025, 0.035]} />
          <meshBasicMaterial color={[1.35, 1.12, 0.84]} toneMapped={false} />
        </mesh>
        {/* Heavy corner bumper rails */}
        {[-0.77, 0.77].map((cx) => (
          <mesh key={cx} position={[cx, 1.21, 0.51]}>
            <boxGeometry args={[0.065, 2.36, 0.09]} />
            <meshStandardMaterial color="#2a3446" roughness={0.38} metalness={0.84} />
          </mesh>
        ))}
        {/* Crisp 512x768 tone-mapped backlit display (cans stay crisp & readable) */}
        <mesh position={[0, 1.21, 0.525]}>
          <planeGeometry args={[1.42, 2.18]} />
          <meshStandardMaterial
            ref={vendScreenMatRef}
            map={vendingTex}
            emissiveMap={vendingTex}
            emissive="#ffffff"
            emissiveIntensity={0.86}
            roughness={0.36}
            metalness={0.06}
          />
        </mesh>
        {/* Flickering neon side tubes */}
        <mesh position={[-0.79, 1.21, 0.54]}>
          <boxGeometry args={[0.032, 2.28, 0.032]} />
          <meshBasicMaterial ref={vendStripLeftRef} color={neonCoralBase} toneMapped={false} />
        </mesh>
        <mesh position={[0.79, 1.21, 0.54]}>
          <boxGeometry args={[0.032, 2.28, 0.032]} />
          <meshBasicMaterial ref={vendStripRightRef} color={neonCyanBase} toneMapped={false} />
        </mesh>
        {/* Small glowing NFC payment reader bezel mounted cleanly on right cabinet flank */}
        <mesh position={[0.80, 1.05, 0.34]}>
          <boxGeometry args={[0.04, 0.18, 0.16]} />
          <meshStandardMaterial color="#111827" roughness={0.28} metalness={0.85} />
        </mesh>
        <pointLight ref={vendLightRef} position={[0, 1.4, 1.75]} color="#ff926e" intensity={6.2} distance={9.5} decay={2} />
      </group>

      {/* Textured AC condenser units */}
      <AcUnit position={[-5.2, 0, -2.5]} rotation={[0, 0.15, 0]} metalMaps={metalMaps} />
      <AcUnit position={[-3.6, 0, -2.8]} rotation={[0, 0.05, 0]} metalMaps={metalMaps} />
      <AcUnit position={[4.6, 0, -3.1]} rotation={[0, -0.25, 0]} metalMaps={metalMaps} />
      <AcUnit position={[5.6, 0, -8.8]} rotation={[0, -0.05, 0]} metalMaps={metalMaps} />

      {/* Floor exhaust conduits */}
      <mesh position={[0.4, 0.14, -9.2]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.14, 8.6, 14]} />
        <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.72} />
      </mesh>
      <mesh position={[-4.5, 0.55, -8.8]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.28, 1.1, 16]} />
        <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.68} />
      </mesh>

      {/* Tall rooftop radio/broadcast tower + scanning parabolic dish */}
      <group position={[-8.4, 3.5, -5.8]}>
        <mesh position={[0, 4.4, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.36, 8.8, 6]} />
          <meshStandardMaterial color="#3c4c66" metalness={0.84} roughness={0.34} />
        </mesh>
        {[1.8, 3.8, 5.8, 7.6].map((y, idx) => (
          <mesh key={y} position={[0, y, 0]}>
            <torusGeometry args={[0.62 - idx * 0.11, 0.025, 8, 18]} />
            <meshStandardMaterial color="#506280" metalness={0.84} roughness={0.3} />
          </mesh>
        ))}
        <group ref={dishRef} position={[0.62, 3.2, 0.25]}>
          <mesh rotation={[0.4, 0, 0]} castShadow>
            <sphereGeometry args={[0.58, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.38]} />
            <meshStandardMaterial color="#91a2bd" metalness={0.58} roughness={0.42} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <mesh position={[0, 8.92, 0]}>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshBasicMaterial color={beaconHdr} toneMapped={false} />
        </mesh>
        <pointLight ref={beaconRef} position={[0, 8.95, 0]} color="#ff4630" intensity={1.8} distance={14} decay={2} />
      </group>

      {/* Detailed industrial elevated water tank (X-bracing, maintenance catwalk, caged ladder, tension hoops, flanged downcomer pipe) */}
      <group position={[10.4, 0, -8.4]}>
        {/* Structural legs + concrete footing pads */}
        {[[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]].map(([lx, lz], i) => (
          <group key={i}>
            <mesh position={[lx, 0.08, lz]} receiveShadow>
              <boxGeometry args={[0.38, 0.16, 0.38]} />
              <meshStandardMaterial color="#1a212e" roughness={0.88} metalness={0.14} />
            </mesh>
            <mesh position={[lx, 1.68, lz]} castShadow>
              <boxGeometry args={[0.14, 3.28, 0.14]} />
              <meshStandardMaterial color="#2e3d54" metalness={0.78} roughness={0.42} />
            </mesh>
          </group>
        ))}
        {/* Horizontal structural tie beams & diagonal X-bracing */}
        {[1.1, 2.2].map((y) => (
          <group key={`tie-${y}`} position={[0, y, 0]}>
            <mesh position={[0, 0, 0.78]}><boxGeometry args={[1.64, 0.07, 0.07]} /><meshStandardMaterial color="#253245" metalness={0.78} roughness={0.46} /></mesh>
            <mesh position={[0, 0, -0.78]}><boxGeometry args={[1.64, 0.07, 0.07]} /><meshStandardMaterial color="#253245" metalness={0.78} roughness={0.46} /></mesh>
            <mesh position={[0.78, 0, 0]}><boxGeometry args={[0.07, 0.07, 1.64]} /><meshStandardMaterial color="#253245" metalness={0.78} roughness={0.46} /></mesh>
            <mesh position={[-0.78, 0, 0]}><boxGeometry args={[0.07, 0.07, 1.64]} /><meshStandardMaterial color="#253245" metalness={0.78} roughness={0.46} /></mesh>
          </group>
        ))}
        {[1, -1].map((s) => (
          <group key={`xb-${s}`}>
            <mesh position={[0, 1.65, s * 0.78]} rotation={[0, 0, 0.78]}>
              <boxGeometry args={[0.045, 2.15, 0.045]} />
              <meshStandardMaterial color="#263347" metalness={0.76} roughness={0.46} />
            </mesh>
            <mesh position={[0, 1.65, s * 0.78]} rotation={[0, 0, -0.78]}>
              <boxGeometry args={[0.045, 2.15, 0.045]} />
              <meshStandardMaterial color="#263347" metalness={0.76} roughness={0.46} />
            </mesh>
          </group>
        ))}
        {/* Perimeter maintenance catwalk deck + handrail */}
        <mesh position={[0, 3.24, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.76, 1.76, 0.1, 20]} />
          <meshStandardMaterial color="#263142" metalness={0.72} roughness={0.5} />
        </mesh>
        <mesh position={[0, 3.74, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.74, 0.025, 6, 24]} />
          <meshStandardMaterial color="#46566e" metalness={0.84} roughness={0.32} />
        </mesh>
        {/* Main riveted steel tank drum + circumferential tension hoops */}
        <mesh position={[0, 4.38, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.38, 1.38, 2.24, 22]} />
          <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.36} />
        </mesh>
        {[3.65, 4.15, 4.65, 5.15].map((hy) => (
          <mesh key={hy} position={[0, hy, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.40, 0.032, 6, 24]} />
            <meshStandardMaterial color="#1f2837" metalness={0.84} roughness={0.38} />
          </mesh>
        ))}
        {/* Conical weathered roof + access hatch */}
        <mesh position={[0, 5.8, 0]} castShadow>
          <coneGeometry args={[1.48, 0.88, 22]} />
          <meshStandardMaterial color="#1f2a3a" roughness={0.74} metalness={0.46} />
        </mesh>
        <mesh position={[0.45, 5.75, 0.55]}>
          <boxGeometry args={[0.38, 0.16, 0.38]} />
          <meshStandardMaterial color="#2c3a4f" metalness={0.78} roughness={0.42} />
        </mesh>
        {/* Vertical access ladder + safety hoops */}
        <group position={[-1.48, 2.6, 0.18]}>
          <mesh position={[0, 0, -0.18]}><boxGeometry args={[0.04, 5.2, 0.04]} /><meshStandardMaterial color="#3c4c63" metalness={0.82} roughness={0.36} /></mesh>
          <mesh position={[0, 0, 0.18]}><boxGeometry args={[0.04, 5.2, 0.04]} /><meshStandardMaterial color="#3c4c63" metalness={0.82} roughness={0.36} /></mesh>
          {[-2.2, -1.5, -0.8, -0.1, 0.6, 1.3, 2.0].map((ry) => (
            <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.36, 6]} />
              <meshStandardMaterial color="#506280" metalness={0.82} roughness={0.35} />
            </mesh>
          ))}
        </group>
        {/* Flanged industrial downcomer water pipe straight to deck */}
        <mesh position={[-0.32, 1.65, 0.92]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 3.3, 12]} />
          <meshStandardMaterial color="#37455a" metalness={0.78} roughness={0.4} />
        </mesh>
        <mesh position={[-0.32, 0.12, 0.92]}>
          <cylinderGeometry args={[0.18, 0.18, 0.08, 12]} />
          <meshStandardMaterial color="#253143" metalness={0.82} roughness={0.45} />
        </mesh>
      </group>

      {/* Overhead foreground catenary utility cables */}
      <mesh geometry={localCableGeo}>
        <meshBasicMaterial color="#0b1018" />
      </mesh>

      {/* Fluttering Shinkai dusk rooftop pennants */}
      <RooftopBanner position={[-9.5, 0.72, -10.4]} colorA="#ff7a59" colorB="#ffd180" windRef={windRef} phase={0} />
      <RooftopBanner position={[2.2, 0.72, -10.4]} colorA="#67d5ff" colorB="#2b4570" windRef={windRef} phase={1.7} />
      <RooftopBanner position={[9.1, 0.72, -10.4]} colorA="#ffd180" colorB="#ff7a59" windRef={windRef} phase={3.1} />

      {/* Physical 3D holographic rooftop billboards with steel framing, struts & scanline shader */}
      <HoloSign
        position={[1.9, 3.72, -9.85]}
        rotation={[0, -0.14, 0]}
        size={[2.95, 1.45]}
        title="DEV.LAB"
        subtitle="PYTHON · JS · EDGE"
        accent="#ff7a59"
        secondary="#ffd180"
        phase={0.4}
        legDrop={3.05}
      />
      <HoloSign
        position={[6.2, 3.05, -9.25]}
        rotation={[0, -0.28, 0]}
        size={[3.5, 1.72]}
        title="ANIME 129+"
        subtitle="ROOFTOP CINEMA"
        accent="#67d5ff"
        secondary="#ff7a59"
        phase={2.9}
        legDrop={2.25}
      />
      <pointLight position={[5.6, 2.7, -8.1]} color="#67d5ff" intensity={4.8} distance={8.5} decay={2} />

      {/* Thin HDR glowing rail strip lighting along rooftop curb */}
      <mesh position={[0, 0.78, -10.5]}>
        <boxGeometry args={[24, 0.035, 0.035]} />
        <meshBasicMaterial color={railStripHdr} toneMapped={false} />
      </mesh>
    </group>
  )
}
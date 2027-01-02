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
  createHoloSignTexture,
  disposeMapSet,
} from './textures.js'
import {
  VendingMachine,
  IndustrialWaterTank,
  AcUnit,
  SatelliteDish,
  CommTower,
  WarningSign,
  MaintenanceLadder,
  VentilationStack,
} from './RooftopProps.jsx'
import RooftopDiscoveries from './RooftopDiscoveries.jsx'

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
  color = '#10142e',
  accent = '#ff762e',
  secondary = '#00e5ff',
  variant = 'default',
  phase = 0,
  legDrop = 2.6,
  rearBrace = true,
  haloTex,
  inspectId = null,
  isActive = false,
  onActivate,
}) {
  const [w, h] = size
  const frameT = 0.048
  const frameD = 0.11
  const hoverRef = useRef(false)
  const boostRef = useRef(0)
  const haloMatRef = useRef()
  const borderMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: variant === 'anime' ? '#00e5ff' : '#ffb86c',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [variant]
  )
  useEffect(() => () => borderMat.dispose(), [borderMat])

  const tex = useMemo(
    () => createHoloSignTexture(title, subtitle, accent, secondary, variant),
    [title, subtitle, accent, secondary, variant]
  )
  useEffect(() => () => tex.dispose(), [tex])

  useEffect(() => {
    return () => {
      if (hoverRef.current) {
        document.body.style.cursor = 'auto'
      }
    }
  }, [])

  const backUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
      uOpacity: { value: 0.10 },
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
      uBoost: { value: 0 },
    }),
    [tex, accent, phase]
  )

  const lampGlow = useMemo(() => new THREE.Color(accent).multiplyScalar(1.48), [accent])
  const secondaryGlow = useMemo(() => new THREE.Color(secondary).multiplyScalar(1.44), [secondary])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    backUniforms.uTime.value = t
    faceUniforms.uTime.value = t

    const targetBoost = isActive ? 1.0 : hoverRef.current ? 0.55 : 0.0
    boostRef.current = THREE.MathUtils.damp(boostRef.current, targetBoost, 7.0, dt)
    const b = boostRef.current
    faceUniforms.uBoost.value = b
    backUniforms.uOpacity.value = 0.10 + b * 0.16
    if (haloMatRef.current) {
      const baseOp = variant === 'anime' ? 0.14 : 0.12
      haloMatRef.current.opacity = baseOp + b * (0.14 + Math.sin(t * 3.8) * 0.025)
    }
    borderMat.opacity = b * (0.76 + Math.sin(t * 4.5) * 0.16)
  })

  const legXs = [-w * 0.36, w * 0.36]
  const interactive = Boolean(inspectId && onActivate)

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation()
              onActivate(inspectId)
            }
          : undefined
      }
      onPointerOver={
        interactive
          ? (e) => {
              e.stopPropagation()
              hoverRef.current = true
              document.body.style.cursor = 'pointer'
            }
          : undefined
      }
      onPointerOut={
        interactive
          ? () => {
              hoverRef.current = false
              document.body.style.cursor = 'auto'
            }
          : undefined
      }
    >
      {/* Recessed physical steel billboard cabinet */}
      <mesh position={[0, 0, -0.11]} castShadow receiveShadow>
        <boxGeometry args={[w + frameT * 1.4, h + frameT * 1.4, 0.12]} />
        <meshStandardMaterial color="#161a2e" metalness={0.8} roughness={0.40} />
      </mesh>

      {/* Perimeter brushed-steel billboard frame */}
      <mesh position={[0, h / 2 + frameT / 2, -0.02]} castShadow>
        <boxGeometry args={[w + frameT * 2, frameT, frameD]} />
        <meshStandardMaterial color="#2a314a" metalness={0.84} roughness={0.32} />
      </mesh>
      <mesh position={[0, -h / 2 - frameT / 2, -0.02]} castShadow>
        <boxGeometry args={[w + frameT * 2, frameT, frameD]} />
        <meshStandardMaterial color="#2a314a" metalness={0.84} roughness={0.32} />
      </mesh>
      <mesh position={[-w / 2 - frameT / 2, 0, -0.02]} castShadow>
        <boxGeometry args={[frameT, h, frameD]} />
        <meshStandardMaterial color="#2a314a" metalness={0.84} roughness={0.32} />
      </mesh>
      <mesh position={[w / 2 + frameT / 2, 0, -0.02]} castShadow>
        <boxGeometry args={[frameT, h, frameD]} />
        <meshStandardMaterial color="#2a314a" metalness={0.84} roughness={0.32} />
      </mesh>

      {/* Glowing HDR neon perimeter tube rails around billboard face */}
      <mesh position={[0, h / 2 + frameT * 0.15, 0.068]}>
        <boxGeometry args={[w + 0.08, 0.028, 0.028]} />
        <meshBasicMaterial color={lampGlow} toneMapped={false} />
      </mesh>
      <mesh position={[0, -h / 2 - frameT * 0.15, 0.068]}>
        <boxGeometry args={[w + 0.08, 0.024, 0.024]} />
        <meshBasicMaterial color={lampGlow} toneMapped={false} />
      </mesh>
      <mesh position={[-w / 2 - frameT * 0.15, 0, 0.068]}>
        <boxGeometry args={[0.024, h + 0.08, 0.024]} />
        <meshBasicMaterial color={lampGlow} toneMapped={false} />
      </mesh>
      <mesh position={[w / 2 + frameT * 0.15, 0, 0.068]}>
        <boxGeometry args={[0.024, h + 0.08, 0.024]} />
        <meshBasicMaterial color={lampGlow} toneMapped={false} />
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
          <meshStandardMaterial color="#3c4666" metalness={0.86} roughness={0.28} />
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
            <boxGeometry args={[0.22, 0.018, 0.05]} />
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
          <mesh position={[lx, -h / 2 - legDrop + 0.03, -0.08]} receiveShadow>
            <boxGeometry args={[0.28, 0.06, 0.28]} />
            <meshStandardMaterial color="#1d2736" metalness={0.8} roughness={0.44} />
          </mesh>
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

      {/* Soft additive volumetric neon scattering halo behind billboard */}
      {haloTex && (
        <mesh position={[0, 0, -0.22]}>
          <planeGeometry args={[w * 1.85, h * 1.9]} />
          <meshBasicMaterial
            ref={haloMatRef}
            map={haloTex}
            color={accent}
            transparent
            opacity={variant === 'anime' ? 0.14 : 0.12}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}

      {/* Interactive hover / active inspect perimeter edge glow (clean frame, no diagonal across art) */}
      {interactive && (
        <group position={[0, 0, 0.072]}>
          <mesh position={[0, h / 2 + 0.068, 0]} material={borderMat}>
            <boxGeometry args={[w + 0.16, 0.026, 0.018]} />
          </mesh>
          <mesh position={[0, -h / 2 - 0.068, 0]} material={borderMat}>
            <boxGeometry args={[w + 0.16, 0.026, 0.018]} />
          </mesh>
          <mesh position={[-w / 2 - 0.068, 0, 0]} material={borderMat}>
            <boxGeometry args={[0.026, h + 0.16, 0.018]} />
          </mesh>
          <mesh position={[w / 2 + 0.068, 0, 0]} material={borderMat}>
            <boxGeometry args={[0.026, h + 0.16, 0.018]} />
          </mesh>
        </group>
      )}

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
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[w * 0.985, h * 0.97]} />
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

function SteamPlume({ position, color = '#d884d8', scale = 1, tex, speed = 0.24, count = 7 }) {
  const refs = useRef([])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    for (let i = 0; i < count; i += 1) {
      const m = refs.current[i]
      if (!m) continue
      const phase = ((t * speed) + i / count) % 1
      m.position.y = phase * 2.2 * scale
      m.position.x = Math.sin(phase * 4.5 + i * 1.7) * 0.28 * scale
      const s = (0.55 + phase * 1.45) * scale
      m.scale.set(s * 1.15, s, 1)
      m.material.opacity = Math.sin(phase * Math.PI) * 0.44
    }
  })
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el }}>
          <planeGeometry args={[1.4, 1.4]} />
          <meshBasicMaterial
            map={tex}
            color={color}
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

export default function RooftopEnvironment({
  quality = 'high',
  weather,
  lightningRef,
  activeInspect = null,
  onInspectVending,
  onInspectBillboard,
  cameraFxRef,
  atmosphereRef,
  dronePov = false,
  dispenseEvent = null,
  onCollectCan,
  onSelectDiscovery,
  neonPreset = 'default',
}) {
  const concreteMaps = useMemo(() => createTarGravelMaps(), [])
  const rippleDistortTex = useMemo(() => createPuddleRippleNormalMap(), [])
  const wallMaps = useMemo(() => createWallPanelMaps(), [])
  const metalMaps = useMemo(() => createRustedMetalMaps(), [])

  const isHigh = quality === 'high'

  // Vibrant HDR neon colors tuned for controlled UnrealBloomPass (threshold 0.95)
  const kioskDoorHdr = useMemo(() => new THREE.Color('#ff8c3a').multiplyScalar(1.18), [])
  const bulbHdr = useMemo(() => new THREE.Color('#ffe0a8').multiplyScalar(1.32), [])
  const neonCoralBase = useMemo(() => new THREE.Color('#ff20c8').multiplyScalar(1.62), []) // Hot magenta (#FF20C8)
  const neonCyanBase = useMemo(() => new THREE.Color('#00e5ff').multiplyScalar(1.58), [])  // Electric cyan (#00E5FF)
  const beaconHdr = useMemo(() => new THREE.Color('#ff3e28').multiplyScalar(1.82), [])
  const railStripCyanHdr = useMemo(() => new THREE.Color('#00e5ff').multiplyScalar(1.32), [])
  const railStripMagHdr = useMemo(() => new THREE.Color('#ff20c8').multiplyScalar(1.32), [])

  const haloTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
    g.addColorStop(0.0, 'rgba(255,255,255,0.92)')
    g.addColorStop(0.38, 'rgba(255,255,255,0.36)')
    g.addColorStop(1.0, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  const localCableGeo = useMemo(
    () =>
      buildCableGeo([
        [[-10.2, 7.6, -6.5], [-4.2, 3.85, -10.0], 0.42],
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
      uIntensity: { value: 0.34 },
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
  const puddleMatRef = useRef()
  const windRef = useRef(0.25)
  const tmpPuddleCol = useMemo(() => new THREE.Color('#101326'), [])
  const tmpVendCol = useMemo(() => new THREE.Color('#ff8fe0'), [])
  const vendBaseCol = useMemo(() => new THREE.Color('#ff8fe0'), [])
  const matchaTint = useMemo(() => new THREE.Color('#16b87c'), [])
  const coralTint = useMemo(() => new THREE.Color('#ff823d'), [])
  const stormTint = useMemo(() => new THREE.Color('#1eaaff'), [])
  const railLeftMatRef = useRef()
  const railRightMatRef = useRef()
  const neonMap = useMemo(
    () => ({
      cyan: new THREE.Color('#00e5ff').multiplyScalar(1.48),
      magenta: new THREE.Color('#ff20c8').multiplyScalar(1.48),
      violet: new THREE.Color('#8b35ff').multiplyScalar(1.52),
      amber: new THREE.Color('#ff8a2e').multiplyScalar(1.45),
    }),
    []
  )

  useEffect(() => {
    rippleUniforms.uOnlyRings.value = isHigh ? 1.0 : 0.0
  }, [isHigh, rippleUniforms])

  const contactTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
    g.addColorStop(0, 'rgba(4,4,12,0.88)')
    g.addColorStop(0.55, 'rgba(5,5,14,0.42)')
    g.addColorStop(1, 'rgba(5,5,14,0)')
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
      contactTex.dispose()
      haloTex.dispose()
    }
  }, [concreteMaps, rippleDistortTex, wallMaps, metalMaps, contactTex, haloTex])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const atmo = atmosphereRef?.current
    const stormTarget = atmo ? atmo.storm : weather === 'storm' ? 1.0 : 0.0
    const drizzleTarget = atmo ? atmo.drizzle : weather === 'drizzle' ? 1.0 : 0.0
    const rippleTarget = atmo ? 0.25 + (atmo.rainLevel || 0) * 0.75 : weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.72 : 0.34
    windRef.current = 0.2 + stormTarget * 0.8 + drizzleTarget * 0.25

    rippleUniforms.uTime.value = t
    rippleUniforms.uIntensity.value = THREE.MathUtils.lerp(rippleUniforms.uIntensity.value, rippleTarget, 0.04)
    rippleUniforms.uStorm.value = THREE.MathUtils.lerp(rippleUniforms.uStorm.value, stormTarget, 0.04)
    rippleUniforms.uDrizzle.value = THREE.MathUtils.lerp(rippleUniforms.uDrizzle.value, drizzleTarget, 0.04)
    rippleUniforms.uLightning.value = lightningRef?.current || 0

    // Gently scroll puddle distortion map so reflected neons, signs & clouds ripple organically
    const drift = 0.012 + drizzleTarget * 0.012 + stormTarget * 0.03
    rippleDistortTex.offset.set(t * drift, t * drift * 0.63)

    // Temporary vending-drink environmental reactions (smoothly fade back to weather preset)
    const fx = cameraFxRef?.current
    let drinkMix = 0
    let drinkId = null
    if (fx?.drinkEffect && fx.drinkEffect.timer > 0) {
      fx.drinkEffect.timer = Math.max(0, fx.drinkEffect.timer - dt)
      const dur = fx.drinkEffect.duration || 9.0
      drinkMix = Math.min(1, fx.drinkEffect.timer / Math.min(2.2, dur))
      drinkId = fx.drinkEffect.id
    }

    if (beaconRef.current) {
      beaconRef.current.intensity = 0.6 + Math.pow(Math.max(0, Math.sin(t * 1.45)), 3) * 2.4
    }
    if (dishRef.current) {
      dishRef.current.rotation.y = 0.7 + Math.sin(t * 0.28) * 0.55
    }

    // Subtle, occasional cyberpunk neon ballast flicker on the vending machine
    const cycle = t % 9.5
    let flick = 1.0
    if (cycle > 8.15 && cycle < 8.42) {
      flick = 0.72 + 0.28 * Math.abs(Math.sin(t * 68.0))
    } else if (cycle > 3.6 && cycle < 3.69) {
      flick = 0.84
    } else {
      flick = 0.96 + 0.04 * Math.sin(t * 2.3)
    }

    const activeTint = drinkId === 'matcha' ? matchaTint : drinkId === 'coral' ? coralTint : drinkId === 'storm' ? stormTint : null
    if (vendLightRef.current) {
      tmpVendCol.copy(vendBaseCol)
      if (activeTint) tmpVendCol.lerp(activeTint, drinkMix * 0.9)
      vendLightRef.current.color.lerp(tmpVendCol, 0.12)
      const pulseBoost = activeTint ? drinkMix * (drinkId === 'storm' ? 4.2 + Math.sin(t * 14) * 1.2 : 2.8) : 0
      vendLightRef.current.intensity = (4.6 + pulseBoost) * flick
    }
    if (puddleMatRef.current) {
      tmpPuddleCol.set(atmo?.puddleTint || '#101326')
      if (drinkId === 'matcha') tmpPuddleCol.lerp(matchaTint, drinkMix * 0.55)
      else if (drinkId === 'coral') tmpPuddleCol.lerp(coralTint, drinkMix * 0.42)
      else if (drinkId === 'storm') tmpPuddleCol.lerp(stormTint, drinkMix * 0.52)
      puddleMatRef.current.color.lerp(tmpPuddleCol, 0.08)
    }
    const neonOverride = neonMap[neonPreset] || null
    if (railLeftMatRef.current) {
      railLeftMatRef.current.color.lerp(neonOverride || railStripMagHdr, 0.08)
    }
    if (railRightMatRef.current) {
      railRightMatRef.current.color.lerp(neonOverride || railStripCyanHdr, 0.08)
    }
    if (vendStripLeftRef.current) {
      vendStripLeftRef.current.color.copy(neonOverride || neonCyanBase)
      if (activeTint) vendStripLeftRef.current.color.lerp(activeTint, drinkMix * 0.75)
      vendStripLeftRef.current.color.multiplyScalar(0.95 + 0.05 * Math.sin(t * 1.9))
    }
    if (vendStripRightRef.current) {
      vendStripRightRef.current.color.copy(neonOverride || neonCoralBase)
      if (activeTint) vendStripRightRef.current.color.lerp(activeTint, drinkMix * 0.75)
      vendStripRightRef.current.color.multiplyScalar(flick)
    }
    if (vendScreenMatRef.current) {
      vendScreenMatRef.current.emissiveIntensity = 0.88 * (0.94 + 0.06 * flick) + drinkMix * 0.35
    }
  })

  return (
    <group>
      {/* Layer 1: Rain-slicked industrial rooftop PBR deck with varied wet/damp/rough concrete */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[46, 26]} />
        <meshStandardMaterial
          map={concreteMaps.map}
          normalMap={concreteMaps.normalMap}
          normalScale={[2.2, 2.2]}
          roughnessMap={concreteMaps.roughnessMap}
          aoMap={concreteMaps.aoMap}
          aoMapIntensity={0.85}
          roughness={0.95}
          metalness={0.14}
          envMapIntensity={0.68}
        />
      </mesh>

      {/* Layer 2 (High tier only): Crisp, rain-rippled planar scene reflections inside broken-up puddles */}
      {isHigh && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, -2]}>
          <planeGeometry args={[46, 26]} />
          <MeshReflectorMaterial
            ref={puddleMatRef}
            key="puddle-refl-high"
            resolution={512}
            blur={[4, 18]}
            mixBlur={0.14}
            mixStrength={1.25}
            mixContrast={1.28}
            mirror={0.84}
            depthScale={0.05}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.5}
            color="#101326"
            alphaMap={concreteMaps.puddleMask}
            distortionMap={rippleDistortTex}
            distortion={weather === 'storm' ? 0.40 : weather === 'drizzle' ? 0.28 : 0.22}
            normalMap={rippleDistortTex}
            normalScale={[0.08, 0.03]}
            roughness={0.05}
            metalness={0.14}
            transparent
            opacity={0.68}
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
        {/* Cabinet latch handle */}
        <mesh position={[-0.22, 0.72, 0.225]}>
          <boxGeometry args={[0.026, 0.14, 0.032]} />
          <meshStandardMaterial color="#6e7f98" roughness={0.32} metalness={0.86} />
        </mesh>
        {/* Rigid galvanized steel side conduit riser */}
        <mesh position={[0.35, 0.42, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.84, 8]} />
          <meshStandardMaterial color="#607086" roughness={0.38} metalness={0.84} />
        </mesh>
        <mesh position={[0.14, 1.09, 0.238]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial color={[0.45, 1.4, 1.8]} toneMapped={false} />
        </mesh>
        <mesh position={[0.06, 1.09, 0.238]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial color={[1.6, 0.85, 0.35]} toneMapped={false} />
        </mesh>
        <WarningSign
          position={[0, 0.46, 0.226]}
          size={[0.36, 0.22]}
          title="440V"
          subtitle="HIGH VOLTAGE"
          accent="#f2b138"
        />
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

      {/* Motivated industrial gooseneck streetlamps casting electric blue & cyan pools onto wet rooftop */}
      <StreetLamp position={[-4.2, 0.72, -10.0]} color="#1677ff" intensity={9.0} />
      <StreetLamp position={[4.6, 0.72, -10.0]} color="#00e5ff" intensity={8.5} />

      {/* Far-left hot magenta neon spill light simulating 新德里 2099 sign illuminating kiosk, parapet & puddles */}
      <pointLight position={[-6.8, 3.6, -5.2]} color="#ff20c8" intensity={11.5} distance={12.0} decay={2} />
      {/* Far-right violet-magenta rim light grazing the industrial water tank */}
      <pointLight position={[12.4, 3.8, -6.4]} color="#b535f6" intensity={9.5} distance={11.0} decay={2} />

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
            metalness={0.22}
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
        {/* Roof-mounted fixed parabolic satellite dish tucked behind kiosk edge to keep 新德里 2099 clean */}
        <SatelliteDish position={[0.4, 3.72, -1.25]} rotation={[0, 0.72, 0]} scale={0.62} />
        {/* Front-right maintenance ladder climbing to kiosk roof */}
        <MaintenanceLadder position={[1.35, 0, 2.18]} height={3.72} />
        {/* Authorized Personnel warning sign near doorway */}
        <WarningSign
          position={[2.24, 1.75, 1.48]}
          rotation={[0, Math.PI / 2, 0]}
          size={[0.64, 0.4]}
          title="CAUTION"
          subtitle="ROOF ACCESS ONLY"
          accent="#ff762e"
        />
        <pointLight position={[3.05, 1.85, 0.3]} color="#ff762e" intensity={9.5} distance={11.0} decay={2} />
      </group>

      {/* Interactive hidden rooftop discoveries revealed by the companion drone spotlight */}
      <RooftopDiscoveries
        cameraFxRef={cameraFxRef}
        dronePov={dronePov}
        onSelectDiscovery={onSelectDiscovery}
      />

      {/* Detailed 3D interactive Neo Delhi 2099 vending machine (real cans, bottles, cartons, glass, controls, NFC terminal) */}
      <VendingMachine
        position={[7.4, 0, -6.2]}
        rotation={[0, -0.45, 0]}
        metalMaps={metalMaps}
        onInspectVending={onInspectVending}
        vendLightRef={vendLightRef}
        vendStripLeftRef={vendStripLeftRef}
        vendStripRightRef={vendStripRightRef}
        vendScreenMatRef={vendScreenMatRef}
        neonCoralBase={neonCoralBase}
        neonCyanBase={neonCyanBase}
        dispenseEvent={dispenseEvent}
        onCollectCan={onCollectCan}
      />

      {/* Textured AC condenser units + realistic cool/warm sunset bounce lighting */}
      <AcUnit position={[-5.2, 0, -2.5]} rotation={[0, 0.15, 0]} metalMaps={metalMaps} />
      <AcUnit position={[-3.6, 0, -2.8]} rotation={[0, 0.05, 0]} metalMaps={metalMaps} />
      <AcUnit position={[4.6, 0, -3.1]} rotation={[0, -0.25, 0]} metalMaps={metalMaps} />
      <AcUnit position={[5.6, 0, -8.8]} rotation={[0, -0.05, 0]} metalMaps={metalMaps} />
      <pointLight position={[-4.4, 1.5, -1.2]} color="#d868c8" intensity={2.4} distance={5.8} decay={2} />
      <pointLight position={[4.2, 1.2, -1.9]} color="#9fbcd8" intensity={3.2} distance={5.8} decay={2} />
      <pointLight position={[4.5, 1.9, -2.6]} color="#ff9955" intensity={2.2} distance={4.2} decay={2} />

      {/* Heavy exhaust duct with flanged pipe-saddle clamps & galvanized rigid conduit */}
      <group>
        <mesh position={[0.4, 0.14, -9.2]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.14, 8.6, 14]} />
          <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.72} />
        </mesh>
        {[-3.2, -1.2, 0.8, 2.8, 4.4].map((sx) => (
          <mesh key={sx} position={[sx, 0.14, -9.2]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.155, 0.022, 6, 14]} />
            <meshStandardMaterial color="#273244" metalness={0.82} roughness={0.44} />
          </mesh>
        ))}
        {/* Rigid galvanized steel cable conduit linking junction cabinet back toward water tank */}
        <mesh position={[6.5, 0.06, -7.8]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 6.2, 8]} />
          <meshStandardMaterial color="#5c6c82" metalness={0.84} roughness={0.38} />
        </mesh>
      </group>

      {/* Upgraded industrial rooftop exhaust mushroom vent stack */}
      <VentilationStack position={[-4.5, 0, -8.8]} metalMaps={metalMaps} />

      {/* Safety railing edge warning signs */}
      <WarningSign
        position={[-0.6, 1.32, -10.68]}
        size={[0.72, 0.42]}
        title="EDGE HAZARD"
        subtitle="KEEP CLEAR"
        accent="#ff762e"
      />
      <WarningSign
        position={[8.4, 1.32, -10.68]}
        size={[0.68, 0.40]}
        title="RESTRICTED"
        subtitle="UTILITY ZONE"
        accent="#ff20c8"
      />

      {/* Tapered 4-leg lattice broadcast antenna tower + scanning parabolic satellite dish + beacon */}
      <CommTower position={[-10.2, 3.5, -6.5]} dishRef={dishRef} beaconRef={beaconRef} beaconHdr={beaconHdr} />

      {/* Detailed industrial elevated water tank (concrete footings, X-bracing w/ turnbuckles, caged ladder, catwalk railing, gate valve) */}
      <IndustrialWaterTank position={[9.8, 0, -7.8]} scale={1.08} metalMaps={metalMaps} />

      {/* Atmospheric rising steam plumes (pink-lavender left of vending + low bottom-right vent) */}
      <SteamPlume position={[6.35, 0.35, -4.6]} color="#d890d8" scale={1.15} tex={haloTex} speed={0.22} count={8} />
      <SteamPlume position={[9.0, 0.08, -2.7]} color="#ebd4fa" scale={0.85} tex={haloTex} speed={0.28} count={7} />

      {/* Overhead foreground catenary utility cables */}
      <mesh geometry={localCableGeo}>
        <meshBasicMaterial color="#0b1018" />
      </mesh>

      {/* Physical 3D holographic rooftop billboards with sleek steel framing, neon tube trims, halos & scanline shader */}
      <HoloSign
        position={[1.55, 3.05, -9.85]}
        rotation={[0, -0.08, 0]}
        size={[3.0, 1.50]}
        title="DEV.LAB"
        subtitle="PYTHON · JS · C++"
        color="#0c0d14"
        accent="#ff762e"
        secondary="#ffb86c"
        variant="devlab"
        phase={0.4}
        legDrop={2.38}
        haloTex={haloTex}
        inspectId="devlab"
        isActive={activeInspect === 'devlab'}
        onActivate={onInspectBillboard}
      />
      <pointLight position={[1.55, 2.75, -8.25]} color="#ff762e" intensity={10.5} distance={11.0} decay={2} />

      <HoloSign
        position={[5.55, 2.85, -9.25]}
        rotation={[0, -0.22, 0]}
        size={[3.6, 1.80]}
        title="ANIME 129+"
        subtitle="ROOFTOP CINEMA"
        color="#041c3d"
        accent="#00e5ff"
        secondary="#ff20c8"
        variant="anime"
        phase={2.9}
        legDrop={2.15}
        haloTex={haloTex}
        inspectId="anime"
        isActive={activeInspect === 'anime'}
        onActivate={onInspectBillboard}
      />
      <pointLight position={[5.35, 2.55, -7.8]} color="#00e5ff" intensity={11.5} distance={11.0} decay={2} />

      {/* HDR neon rail strips along rooftop curb (magenta left -> cyan center/right) */}
      <mesh position={[-6.5, 0.78, -10.5]}>
        <boxGeometry args={[12, 0.04, 0.04]} />
        <meshBasicMaterial ref={railLeftMatRef} color={railStripMagHdr} toneMapped={false} />
      </mesh>
      <mesh position={[5.5, 0.78, -10.5]}>
        <boxGeometry args={[13, 0.04, 0.04]} />
        <meshBasicMaterial ref={railRightMatRef} color={railStripCyanHdr} toneMapped={false} />
      </mesh>
    </group>
  )
}
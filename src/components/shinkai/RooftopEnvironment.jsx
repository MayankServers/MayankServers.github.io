import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { puddleRippleVertexShader, puddleRippleFragmentShader } from './shaders/puddleRippleShader.js'
import { bannerVertexShader, bannerFragmentShader } from './shaders/bannerShader.js'
import { hologramVertexShader, hologramFragmentShader } from './shaders/hologramShader.js'
import {
  createRooftopConcreteMaps,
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

function StreetLamp({ position, color = '#ffd180', intensity = 11 }) {
  const glowColor = useMemo(() => new THREE.Color(color).multiplyScalar(1.9), [color])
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

function HoloSign({
  position,
  rotation = [0, 0, 0],
  size = [3.4, 1.65],
  title,
  subtitle,
  color = '#162238',
  accent = '#ff7a59',
  secondary = '#67d5ff',
}) {
  const tex = useMemo(
    () => createHoloSignTexture(title, subtitle, accent, secondary),
    [title, subtitle, accent, secondary]
  )
  useEffect(() => () => tex.dispose(), [tex])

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
      <mesh position={[-size[0] * 0.34, -size[1] * 0.72, -0.05]} castShadow>
        <boxGeometry args={[0.06, size[1] * 0.6, 0.06]} />
        <meshStandardMaterial color="#2f3f58" metalness={0.78} roughness={0.38} />
      </mesh>
      <mesh position={[size[0] * 0.34, -size[1] * 0.72, -0.05]} castShadow>
        <boxGeometry args={[0.06, size[1] * 0.6, 0.06]} />
        <meshStandardMaterial color="#2f3f58" metalness={0.78} roughness={0.38} />
      </mesh>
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
        <meshBasicMaterial map={tex} transparent opacity={0.96} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function RooftopEnvironment({ quality = 'high', weather, lightningRef }) {
  const concreteMaps = useMemo(() => createRooftopConcreteMaps(), [])
  const wallMaps = useMemo(() => createWallPanelMaps(), [])
  const metalMaps = useMemo(() => createRustedMetalMaps(), [])
  const vendingTex = useMemo(() => createVendingDisplayTexture(), [])

  const isHigh = quality === 'high'

  // HDR emissive colors (> 1.0 luminance) so UnrealBloomPass (threshold 0.88) only blooms neon & practical lights
  const kioskDoorHdr = useMemo(() => new THREE.Color('#ffd180').multiplyScalar(1.45), [])
  const bulbHdr = useMemo(() => new THREE.Color('#ffe8bd').multiplyScalar(2.1), [])
  const neonCoralHdr = useMemo(() => new THREE.Color('#ff6e4d').multiplyScalar(1.9), [])
  const neonCyanHdr = useMemo(() => new THREE.Color('#5cd2ff').multiplyScalar(1.85), [])
  const beaconHdr = useMemo(() => new THREE.Color('#ff4a30').multiplyScalar(2.4), [])
  const railStripHdr = useMemo(() => new THREE.Color('#ff885e').multiplyScalar(1.5), [])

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

  const rippleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0.28 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uOnlyRings: { value: isHigh ? 1.0 : 0.0 },
      uRoughMap: { value: concreteMaps.roughnessMap },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [concreteMaps]
  )
  const beaconRef = useRef()
  const dishRef = useRef()
  const windRef = useRef(0.25)

  useEffect(() => {
    rippleUniforms.uOnlyRings.value = isHigh ? 1.0 : 0.0
  }, [isHigh, rippleUniforms])

  useEffect(() => {
    return () => {
      disposeMapSet(concreteMaps)
      disposeMapSet(wallMaps)
      disposeMapSet(metalMaps)
      vendingTex.dispose()
    }
  }, [concreteMaps, wallMaps, metalMaps, vendingTex])

  const targetRipple = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.72 : 0.26
  windRef.current = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.45 : 0.22

  useFrame((state) => {
    const t = state.clock.elapsedTime
    rippleUniforms.uTime.value = t
    rippleUniforms.uIntensity.value = THREE.MathUtils.lerp(rippleUniforms.uIntensity.value, targetRipple, 0.04)
    rippleUniforms.uStorm.value = THREE.MathUtils.lerp(rippleUniforms.uStorm.value, weather === 'storm' ? 1.0 : 0.0, 0.04)
    rippleUniforms.uDrizzle.value = THREE.MathUtils.lerp(rippleUniforms.uDrizzle.value, weather === 'drizzle' ? 1.0 : 0.0, 0.04)
    rippleUniforms.uLightning.value = lightningRef?.current || 0
    if (beaconRef.current) {
      beaconRef.current.intensity = 0.6 + Math.max(0, Math.sin(t * 2.2)) ** 2 * 2.4
    }
    if (dishRef.current) {
      dishRef.current.rotation.y = 0.7 + Math.sin(t * 0.28) * 0.55
    }
  })

  return (
    <group>
      {/* Rain-slicked wet asphalt/concrete deck: MeshReflectorMaterial on High, roughness-mapped PBR on Medium */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[46, 26]} />
        {isHigh ? (
          <MeshReflectorMaterial
            key="reflector-high"
            resolution={512}
            blur={[220, 70]}
            mixBlur={0.85}
            mixStrength={2.25}
            mixContrast={1.06}
            mirror={0.78}
            depthScale={0.18}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#a9b6cc"
            map={concreteMaps.map}
            normalMap={concreteMaps.normalMap}
            normalScale={[0.45, 0.45]}
            roughnessMap={concreteMaps.roughnessMap}
            roughness={1.0}
            metalness={0.55}
          />
        ) : (
          <meshStandardMaterial
            key="standard-med"
            map={concreteMaps.map}
            normalMap={concreteMaps.normalMap}
            normalScale={[0.45, 0.45]}
            roughnessMap={concreteMaps.roughnessMap}
            roughness={1.0}
            metalness={0.48}
          />
        )}
      </mesh>

      {/* Ripple rings (High: rings only above real reflector; Medium: full single-pass puddle sheen) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -2]}>
        <planeGeometry args={[46, 26]} />
        <shaderMaterial
          vertexShader={puddleRippleVertexShader}
          fragmentShader={puddleRippleFragmentShader}
          uniforms={rippleUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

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

      {/* Steel safety railing bars */}
      {[1.06, 1.5].map((y) => (
        <mesh key={y} position={[0, y, -10.8]} castShadow>
          <boxGeometry args={[45.6, 0.055, 0.055]} />
          <meshStandardMaterial color="#46566e" metalness={0.82} roughness={0.32} />
        </mesh>
      ))}
      {Array.from({ length: 21 }, (_, i) => -20 + i * 2).map((x) => (
        <mesh key={x} position={[x, 1.09, -10.8]} castShadow>
          <boxGeometry args={[0.065, 0.88, 0.065]} />
          <meshStandardMaterial color="#38475e" metalness={0.78} roughness={0.36} />
        </mesh>
      ))}

      {/* Motivated industrial gooseneck streetlamps casting warm & cool pools onto wet asphalt */}
      <StreetLamp position={[-4.2, 0.72, -10.0]} color="#ffd180" intensity={12} />
      <StreetLamp position={[4.6, 0.72, -10.0]} color="#67d5ff" intensity={10} />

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
        <pointLight position={[3.05, 1.85, 0.3]} color="#ffd180" intensity={16} distance={12} decay={2} />
      </group>

      {/* Richly textured rooftop vending machine */}
      <group position={[7.4, 0, -6.2]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.55, 2.36, 1.05]} />
          <meshStandardMaterial
            map={metalMaps.map}
            normalMap={metalMaps.normalMap}
            roughnessMap={metalMaps.roughnessMap}
            roughness={1.0}
            metalness={0.64}
          />
        </mesh>
        <mesh position={[0, 1.18, 0.54]}>
          <planeGeometry args={[1.42, 2.18]} />
          <meshBasicMaterial map={vendingTex} toneMapped={false} />
        </mesh>
        <mesh position={[-0.78, 1.18, 0.52]}>
          <boxGeometry args={[0.032, 2.28, 0.032]} />
          <meshBasicMaterial color={neonCoralHdr} toneMapped={false} />
        </mesh>
        <mesh position={[0.78, 1.18, 0.52]}>
          <boxGeometry args={[0.032, 2.28, 0.032]} />
          <meshBasicMaterial color={neonCyanHdr} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 1.4, 1.75]} color="#ff926e" intensity={10} distance={10} decay={2} />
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
        <pointLight ref={beaconRef} position={[0, 8.95, 0]} color="#ff5538" intensity={2.0} distance={14} decay={2} />
      </group>

      {/* Rusted elevated water tank */}
      <group position={[10.4, 0, -8.4]}>
        {[[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 1.65, lz]} castShadow>
            <boxGeometry args={[0.16, 3.3, 0.16]} />
            <meshStandardMaterial color="#2f3f58" metalness={0.74} roughness={0.45} />
          </mesh>
        ))}
        <mesh position={[0, 4.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.38, 1.38, 2.2, 18]} />
          <meshStandardMaterial map={metalMaps.map} normalMap={metalMaps.normalMap} roughnessMap={metalMaps.roughnessMap} roughness={1.0} metalness={0.48} />
        </mesh>
        <mesh position={[0, 5.75, 0]} castShadow>
          <coneGeometry args={[1.48, 0.85, 18]} />
          <meshStandardMaterial color="#1f2a3a" roughness={0.78} metalness={0.4} />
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
      <pointLight position={[5.6, 2.7, -8.1]} color="#67d5ff" intensity={6.5} distance={8.5} decay={2} />

      {/* Thin HDR glowing rail strip lighting along rooftop curb */}
      <mesh position={[0, 0.78, -10.5]}>
        <boxGeometry args={[24, 0.035, 0.035]} />
        <meshBasicMaterial color={railStripHdr} toneMapped={false} />
      </mesh>
    </group>
  )
}
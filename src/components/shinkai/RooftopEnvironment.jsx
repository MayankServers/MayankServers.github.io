import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { puddleRippleVertexShader, puddleRippleFragmentShader } from './shaders/puddleRippleShader.js'
import { bannerVertexShader, bannerFragmentShader } from './shaders/bannerShader.js'
import { hologramVertexShader, hologramFragmentShader } from './shaders/hologramShader.js'
import {
  createRooftopConcreteMaps,
  createWallPanelMaps,
  createBrushedMetalMaps,
  createVendingDisplayTexture,
  createHoloSignTexture,
  disposeMapSet,
} from './textures.js'

function AcUnit({ position, rotation = [0, 0, 0], metalMaps }) {
  const fanRef = useRef()
  useFrame((_, delta) => {
    if (fanRef.current) fanRef.current.rotation.z += Math.min(delta, 0.05) * 3.8
  })
  return (
    <group position={position} rotation={rotation}>
      {/* Contact shadow */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.62, 1.12]} />
        <meshBasicMaterial color="#060a14" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      {/* Vibration rubber feet */}
      {[[-0.5, -0.26], [0.5, -0.26], [-0.5, 0.26], [0.5, 0.26]].map(([fx, fz], i) => (
        <mesh key={i} position={[fx, 0.05, fz]}>
          <boxGeometry args={[0.16, 0.1, 0.14]} />
          <meshStandardMaterial color="#121928" roughness={0.95} />
        </mesh>
      ))}
      {/* Brushed metal cabinet */}
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[1.22, 0.92, 0.72]} />
        <meshStandardMaterial
          map={metalMaps.map}
          bumpMap={metalMaps.bumpMap}
          bumpScale={0.015}
          color="#8fa3c4"
          roughness={0.58}
          metalness={0.55}
        />
      </mesh>
      {/* Top rain cap */}
      <mesh position={[0, 1.04, 0]}>
        <boxGeometry args={[1.28, 0.06, 0.78]} />
        <meshStandardMaterial color="#1c273d" roughness={0.62} metalness={0.58} />
      </mesh>
      {/* Fan grill recess */}
      <mesh position={[-0.2, 0.56, 0.365]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.04, 24]} />
        <meshStandardMaterial color="#0c1322" roughness={0.92} />
      </mesh>
      {/* Protective ring */}
      <mesh position={[-0.2, 0.56, 0.395]}>
        <torusGeometry args={[0.31, 0.016, 8, 28]} />
        <meshStandardMaterial color="#4b5f82" metalness={0.75} roughness={0.32} />
      </mesh>
      {/* Spinning blades */}
      <group ref={fanRef} position={[-0.2, 0.56, 0.382]}>
        <mesh>
          <boxGeometry args={[0.52, 0.075, 0.018]} />
          <meshStandardMaterial color="#42587d" metalness={0.68} roughness={0.35} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.52, 0.075, 0.018]} />
          <meshStandardMaterial color="#42587d" metalness={0.68} roughness={0.35} />
        </mesh>
      </group>
      {/* Louver slats */}
      {[0.28, 0.4, 0.52, 0.64, 0.76, 0.86].map((y) => (
        <mesh key={y} position={[0.35, y, 0.365]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.36, 0.032, 0.024]} />
          <meshStandardMaterial color="#152033" metalness={0.5} roughness={0.6} />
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
      <mesh position={[0, 1.35, 0]}>
        <cylinderGeometry args={[0.028, 0.034, 2.7, 8]} />
        <meshStandardMaterial color="#46597a" metalness={0.78} roughness={0.3} />
      </mesh>
      <mesh position={[0.26, 2.55, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.58, 8]} />
        <meshStandardMaterial color="#46597a" metalness={0.78} roughness={0.3} />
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
  color = '#1b2944',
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
      uOpacity: { value: 0.22 },
    }),
    [color, accent]
  )
  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
  })
  return (
    <group position={position} rotation={rotation}>
      {/* Support stanchions grounding the sign on the parapet rail */}
      <mesh position={[-size[0] * 0.34, -size[1] * 0.72, -0.05]}>
        <boxGeometry args={[0.06, size[1] * 0.6, 0.06]} />
        <meshStandardMaterial color="#3b4d6d" metalness={0.75} roughness={0.35} />
      </mesh>
      <mesh position={[size[0] * 0.34, -size[1] * 0.72, -0.05]}>
        <boxGeometry args={[0.06, size[1] * 0.6, 0.06]} />
        <meshStandardMaterial color="#3b4d6d" metalness={0.75} roughness={0.35} />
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
        <meshBasicMaterial map={tex} transparent opacity={0.94} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default function RooftopEnvironment({ tier, weather, lightningRef }) {
  const concreteMaps = useMemo(() => createRooftopConcreteMaps(), [])
  const wallMaps = useMemo(() => createWallPanelMaps(), [])
  const metalMaps = useMemo(() => createBrushedMetalMaps(), [])
  const vendingTex = useMemo(() => createVendingDisplayTexture(), [])

  const rippleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0.18 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uRoughMap: { value: concreteMaps.roughnessMap },
    }),
    [concreteMaps]
  )
  const beaconRef = useRef()
  const dishRef = useRef()
  const windRef = useRef(0.25)

  useEffect(() => {
    return () => {
      disposeMapSet(concreteMaps)
      disposeMapSet(wallMaps)
      disposeMapSet(metalMaps)
      vendingTex.dispose()
    }
  }, [concreteMaps, wallMaps, metalMaps, vendingTex])

  const targetRipple = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.68 : 0.18
  windRef.current = weather === 'storm' ? 1.0 : weather === 'drizzle' ? 0.45 : 0.22

  useFrame((state) => {
    const t = state.clock.elapsedTime
    rippleUniforms.uTime.value = t
    rippleUniforms.uIntensity.value = THREE.MathUtils.lerp(rippleUniforms.uIntensity.value, targetRipple, 0.04)
    rippleUniforms.uStorm.value = THREE.MathUtils.lerp(rippleUniforms.uStorm.value, weather === 'storm' ? 1.0 : 0.0, 0.04)
    rippleUniforms.uDrizzle.value = THREE.MathUtils.lerp(rippleUniforms.uDrizzle.value, weather === 'drizzle' ? 1.0 : 0.0, 0.04)
    rippleUniforms.uLightning.value = lightningRef?.current || 0
    if (beaconRef.current) {
      const pulse = 0.4 + Math.max(0, Math.sin(t * 2.2)) ** 2 * 1.45
      beaconRef.current.intensity = pulse
    }
    if (dishRef.current) {
      dishRef.current.rotation.y = 0.7 + Math.sin(t * 0.28) * 0.55
    }
  })

  return (
    <group>
      {/* Single-pass textured concrete rooftop deck (blazing 60 FPS everywhere) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[46, 26]} />
        <meshStandardMaterial
          map={concreteMaps.map}
          bumpMap={concreteMaps.bumpMap}
          bumpScale={tier === 'high' ? 0.03 : 0.015}
          roughnessMap={concreteMaps.roughnessMap}
          roughness={0.85}
          metalness={0.42}
        />
      </mesh>

      {/* HD wet-puddle mirror reflection overlay (sunset, window columns, sky-train, kiosk/vending glow, ripples) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, -2]}>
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

      {/* Textured precast parapet walls extending across ultrawide viewports */}
      <mesh position={[0, 0.36, -10.8]}>
        <boxGeometry args={[46.4, 0.72, 0.56]} />
        <meshStandardMaterial
          map={wallMaps.map}
          bumpMap={wallMaps.bumpMap}
          bumpScale={0.03}
          color="#9db0d1"
          roughness={0.82}
          metalness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.74, -10.8]}>
        <boxGeometry args={[46.6, 0.08, 0.66]} />
        <meshStandardMaterial color="#3c4f70" roughness={0.6} metalness={0.45} />
      </mesh>
      <mesh position={[-22.9, 0.36, -2]}>
        <boxGeometry args={[0.56, 0.72, 26]} />
        <meshStandardMaterial map={wallMaps.map} bumpMap={wallMaps.bumpMap} bumpScale={0.03} color="#8fa2c4" roughness={0.84} />
      </mesh>
      <mesh position={[22.9, 0.36, -2]}>
        <boxGeometry args={[0.56, 0.72, 26]} />
        <meshStandardMaterial map={wallMaps.map} bumpMap={wallMaps.bumpMap} bumpScale={0.03} color="#8fa2c4" roughness={0.84} />
      </mesh>

      {/* Steel safety railing bars */}
      {[1.06, 1.5].map((y) => (
        <mesh key={y} position={[0, y, -10.8]}>
          <boxGeometry args={[45.6, 0.055, 0.055]} />
          <meshStandardMaterial color="#586c91" metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
      {Array.from({ length: 21 }, (_, i) => -20 + i * 2).map((x) => (
        <mesh key={x} position={[x, 1.09, -10.8]}>
          <boxGeometry args={[0.065, 0.88, 0.065]} />
          <meshStandardMaterial color="#445675" metalness={0.76} roughness={0.34} />
        </mesh>
      ))}

      {/* Rooftop access kiosk */}
      <group position={[-7.8, 0, -5.2]}>
        <mesh position={[0, 1.75, 0]}>
          <boxGeometry args={[4.4, 3.5, 4.1]} />
          <meshStandardMaterial
            map={wallMaps.map}
            bumpMap={wallMaps.bumpMap}
            bumpScale={0.032}
            color="#96a9c9"
            roughness={0.78}
            metalness={0.24}
          />
        </mesh>
        <mesh position={[0, 3.6, 0]}>
          <boxGeometry args={[4.75, 0.24, 4.45]} />
          <meshStandardMaterial map={metalMaps.map} bumpMap={metalMaps.bumpMap} bumpScale={0.015} color="#7688a8" roughness={0.55} metalness={0.55} />
        </mesh>
        <mesh position={[2.22, 1.25, 0.3]}>
          <boxGeometry args={[0.06, 2.38, 1.4]} />
          <meshBasicMaterial color="#ffd180" toneMapped={false} />
        </mesh>
        <mesh position={[2.68, 2.55, 0.3]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[1.08, 0.08, 1.96]} />
          <meshStandardMaterial map={metalMaps.map} bumpMap={metalMaps.bumpMap} bumpScale={0.015} color="#7689ab" metalness={0.72} roughness={0.34} />
        </mesh>
        {[-0.55, 0, 0.55].map((z) => (
          <mesh key={z} position={[2.92, 2.42, 0.3 + z]}>
            <sphereGeometry args={[0.048, 10, 10]} />
            <meshBasicMaterial color="#ffe5b4" toneMapped={false} />
          </mesh>
        ))}
        <pointLight position={[3.0, 1.8, 0.3]} color="#ffd180" intensity={9} distance={10} decay={2} />
      </group>

      {/* Richly textured rooftop vending machine */}
      <group position={[7.4, 0, -6.2]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.0, 1.45]} />
          <meshBasicMaterial color="#050912" transparent opacity={0.55} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.18, 0]}>
          <boxGeometry args={[1.55, 2.36, 1.05]} />
          <meshStandardMaterial
            map={metalMaps.map}
            bumpMap={metalMaps.bumpMap}
            bumpScale={0.015}
            color="#8598ba"
            roughness={0.44}
            metalness={0.62}
          />
        </mesh>
        <mesh position={[0, 1.18, 0.54]}>
          <planeGeometry args={[1.42, 2.18]} />
          <meshBasicMaterial map={vendingTex} toneMapped={false} />
        </mesh>
        <mesh position={[-0.78, 1.18, 0.52]}>
          <boxGeometry args={[0.03, 2.28, 0.03]} />
          <meshBasicMaterial color="#ff7a59" toneMapped={false} />
        </mesh>
        <mesh position={[0.78, 1.18, 0.52]}>
          <boxGeometry args={[0.03, 2.28, 0.03]} />
          <meshBasicMaterial color="#67d5ff" toneMapped={false} />
        </mesh>
        <pointLight position={[0, 1.4, 1.7]} color="#ffa67c" intensity={6.5} distance={8} decay={2} />
      </group>

      {/* Textured AC condenser units */}
      <AcUnit position={[-5.2, 0, -2.5]} rotation={[0, 0.15, 0]} metalMaps={metalMaps} />
      <AcUnit position={[-3.6, 0, -2.8]} rotation={[0, 0.05, 0]} metalMaps={metalMaps} />
      <AcUnit position={[4.6, 0, -3.1]} rotation={[0, -0.25, 0]} metalMaps={metalMaps} />
      <AcUnit position={[5.6, 0, -8.8]} rotation={[0, -0.05, 0]} metalMaps={metalMaps} />

      {/* Floor exhaust conduits */}
      <mesh position={[0.4, 0.14, -9.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.14, 0.14, 8.6, 14]} />
        <meshStandardMaterial map={metalMaps.map} color="#7c90b0" metalness={0.72} roughness={0.38} />
      </mesh>
      <mesh position={[-4.5, 0.55, -8.8]}>
        <cylinderGeometry args={[0.24, 0.28, 1.1, 16]} />
        <meshStandardMaterial map={metalMaps.map} color="#6f82a3" metalness={0.68} roughness={0.44} />
      </mesh>

      {/* Tall rooftop radio/broadcast tower + scanning parabolic dish */}
      <group position={[-8.4, 3.5, -5.8]}>
        <mesh position={[0, 4.4, 0]}>
          <cylinderGeometry args={[0.09, 0.36, 8.8, 6]} />
          <meshStandardMaterial color="#485b7e" metalness={0.82} roughness={0.32} />
        </mesh>
        {[1.8, 3.8, 5.8, 7.6].map((y, idx) => (
          <mesh key={y} position={[0, y, 0]}>
            <torusGeometry args={[0.62 - idx * 0.11, 0.025, 8, 18]} />
            <meshStandardMaterial color="#5c7198" metalness={0.82} roughness={0.28} />
          </mesh>
        ))}
        <group ref={dishRef} position={[0.62, 3.2, 0.25]}>
          <mesh rotation={[0.4, 0, 0]}>
            <sphereGeometry args={[0.58, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.38]} />
            <meshStandardMaterial color="#a8b9d6" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <mesh position={[0, 8.92, 0]}>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshBasicMaterial color="#ff5e43" toneMapped={false} />
        </mesh>
        <pointLight ref={beaconRef} position={[0, 8.95, 0]} color="#ff5e43" intensity={1.4} distance={14} decay={2} />
      </group>

      {/* Textured elevated water tank silhouette */}
      <group position={[10.4, 0, -8.4]}>
        {[[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 1.65, lz]}>
            <boxGeometry args={[0.16, 3.3, 0.16]} />
            <meshStandardMaterial color="#3c4f70" metalness={0.72} roughness={0.42} />
          </mesh>
        ))}
        <mesh position={[0, 4.35, 0]}>
          <cylinderGeometry args={[1.38, 1.38, 2.2, 18]} />
          <meshStandardMaterial map={metalMaps.map} bumpMap={metalMaps.bumpMap} bumpScale={0.02} color="#8295b5" roughness={0.62} metalness={0.46} />
        </mesh>
        <mesh position={[0, 5.75, 0]}>
          <coneGeometry args={[1.48, 0.85, 18]} />
          <meshStandardMaterial color="#25344f" roughness={0.72} metalness={0.38} />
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
      <mesh position={[0, 0.78, -10.5]}>
        <boxGeometry args={[24, 0.035, 0.035]} />
        <meshBasicMaterial color="#ff966e" toneMapped={false} />
      </mesh>
    </group>
  )
}
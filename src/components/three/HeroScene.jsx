import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useQualityTier, usePageVisible } from '../../hooks/useEnvironment.js'

// Read shared pointer ref; rotate camera via useFrame only (no React state)
function CameraRig({ pointerRef, enabled }) {
  const { camera } = useThree()
  useFrame(() => {
    if (!enabled || !pointerRef.current) return
    const { x, y } = pointerRef.current
    camera.position.x += (x * 0.8 - camera.position.x) * 0.04
    camera.position.y += (-y * 0.5 - camera.position.y) * 0.04
    camera.lookAt(0, 0, 0)
  })
  return null
}

function Planet({ spin }) {
  const group = useRef()
  const halo = useRef()
  useFrame((state, delta) => {
    if (group.current && spin) group.current.rotation.y += delta * 0.08
    if (halo.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 0.8) * 0.03
      halo.current.scale.setScalar(s)
    }
  })
  return (
    <group ref={group} position={[0.6, 0.2, 0]}>
      <mesh>
        <sphereGeometry args={[2, 48, 48]} />
        <meshStandardMaterial
          color="#1a1030"
          roughness={0.35}
          metalness={0.85}
          emissive="#3a1a7a"
          emissiveIntensity={0.45}
        />
      </mesh>
      <mesh scale={1.02}>
        <sphereGeometry args={[2, 48, 48]} />
        <meshBasicMaterial color="#8b3dff" transparent opacity={0.12} side={THREE.BackSide} />
      </mesh>
      <mesh ref={halo} scale={1.25}>
        <sphereGeometry args={[2, 24, 24]} />
        <meshBasicMaterial
          color="#6a2eff"
          transparent
          opacity={0.14}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {[-0.8, 0.3, 1.1].map((lat, i) => (
        <mesh key={i} position={[Math.sin(lat * 2.1) * 1.2, lat, Math.cos(lat * 2.1) * 1.2]}>
          <sphereGeometry args={[0.55 - i * 0.08, 20, 20]} />
          <meshStandardMaterial
            color={i % 2 ? '#241040' : '#150a28'}
            roughness={0.5}
            metalness={0.9}
            emissive="#5a2ee0"
            emissiveIntensity={0.25}
          />
        </mesh>
      ))}
    </group>
  )
}

function MetalRing({ spin }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current) return
    if (spin) {
      ref.current.rotation.z += delta * 0.15
      ref.current.rotation.x = Math.PI / 2.4 + Math.sin(state.clock.elapsedTime * 0.3) * 0.06
    }
  })
  return (
    <group ref={ref} position={[0.6, 0.2, 0]} rotation={[Math.PI / 2.4, 0, 0]}>
      <mesh>
        <torusGeometry args={[3.1, 0.09, 16, 96]} />
        <meshStandardMaterial
          color="#c9c9d8"
          roughness={0.15}
          metalness={1}
          emissive="#24a8ff"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh rotation={[0, 0, 0.5]} position={[0, 0, 0.18]}>
        <torusGeometry args={[3.35, 0.025, 12, 96]} />
        <meshStandardMaterial
          color="#8b3dff"
          roughness={0.3}
          metalness={0.9}
          emissive="#8b3dff"
          emissiveIntensity={1.4}
        />
      </mesh>
    </group>
  )
}

// All asteroids in ONE instanced mesh — a single draw call
function Asteroids({ count, spin }) {
  const mesh = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const rocks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i / count) * Math.PI * 2,
        radius: 3.6 + Math.random() * 1.6,
        y: (Math.random() - 0.5) * 2.4,
        scale: 0.05 + Math.random() * 0.12,
        speed: 0.05 + Math.random() * 0.15,
        phase: Math.random() * Math.PI * 2,
      })),
    [count]
  )

  useFrame((state, delta) => {
    if (!mesh.current) return
    const t = state.clock.elapsedTime
    for (let i = 0; i < count; i++) {
      const r = rocks[i]
      dummy.position.set(
        Math.cos(r.angle + t * 0.05) * r.radius,
        r.y + Math.sin(t * 0.5 + r.phase) * 0.25,
        Math.sin(r.angle + t * 0.05) * r.radius
      )
      dummy.rotation.set(t * r.speed, r.angle, t * r.speed * 0.7)
      dummy.scale.setScalar(r.scale)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    if (spin) mesh.current.rotation.y = 0 // individual motion handled above
  })

  return (
    <group position={[0.6, 0.2, 0]}>
      <instancedMesh ref={mesh} args={[null, null, count]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3d3a52" roughness={0.7} metalness={0.6} />
      </instancedMesh>
    </group>
  )
}

function Starfield({ count, spin }) {
  const ref = useRef()
  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const purple = new THREE.Color('#8b3dff')
    const blue = new THREE.Color('#24a8ff')
    const white = new THREE.Color('#ffffff')
    for (let i = 0; i < count; i++) {
      const r = 14 + Math.random() * 26
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)
      const c = Math.random() > 0.7 ? (Math.random() > 0.5 ? purple : blue) : white
      c.toArray(col, i * 3)
    }
    return [pos, col]
  }, [count])

  useFrame((_, delta) => {
    if (ref.current && spin) ref.current.rotation.y += delta * 0.008
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.09} vertexColors transparent opacity={0.85} sizeAttenuation depthWrite={false} />
    </points>
  )
}

function Character({ spin }) {
  const ref = useRef()
  useFrame((state) => {
    if (ref.current && spin) ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.25) * 0.3
  })
  return (
    <group ref={ref} position={[0.6, -2.7, 1.6]} scale={1.1}>
      <mesh position={[0, 0.9, 0]}>
        <coneGeometry args={[0.75, 1.9, 20]} />
        <meshStandardMaterial color="#0b0818" roughness={0.85} metalness={0.2} />
      </mesh>
      <mesh position={[0, 2.1, 0]}>
        <sphereGeometry args={[0.34, 20, 20]} />
        <meshStandardMaterial color="#0b0818" roughness={0.85} metalness={0.2} />
      </mesh>
      <mesh position={[0, 2.12, 0.24]}>
        <boxGeometry args={[0.44, 0.09, 0.06]} />
        <meshBasicMaterial color="#24a8ff" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.12, 0.6]} color="#24a8ff" intensity={2.2} distance={3} />
      <mesh position={[0, 1.55, 0.32]} rotation={[0.2, 0, 0]}>
        <torusGeometry args={[0.42, 0.025, 10, 32]} />
        <meshBasicMaterial color="#8b3dff" toneMapped={false} />
      </mesh>
    </group>
  )
}

function Scene({ tier, pointerRef, active }) {
  const spin = active
  const reduced = tier === 'low'
  return (
    <>
      <ambientLight intensity={0.25} />
      <pointLight position={[6, 4, 6]} intensity={40} color="#8b3dff" />
      <pointLight position={[-6, -3, 4]} intensity={25} color="#24a8ff" />
      <pointLight position={[0, 6, -6]} intensity={15} color="#b26bff" />
      <Planet spin={spin && !reduced} />
      <MetalRing spin={spin && !reduced} />
      <Asteroids count={tier === 'high' ? 14 : 8} spin={spin && !reduced} />
      <Starfield count={tier === 'high' ? 700 : tier === 'mid' ? 400 : 250} spin={spin && !reduced} />
      <Character spin={spin && !reduced} />
      {tier === 'high' && (
        <pointLight position={[0, 0, 5]} intensity={10} color="#b26bff" />
      )}
      <CameraRig pointerRef={pointerRef} enabled={active && !reduced} />
    </>
  )
}

export default function HeroScene({ pointerRef }) {
  const tier = useQualityTier()
  const pageVisible = usePageVisible()

  // Pause the render loop entirely when tab hidden
  const frameloop = pageVisible ? 'always' : 'never'

  return (
    <Canvas
      camera={{ position: [0, 0, 9], fov: tier === 'low' ? 60 : 48 }}
      dpr={[1, tier === 'high' ? 1.75 : tier === 'mid' ? 1.25 : 1]}
      frameloop={frameloop}
      gl={{
        antialias: tier === 'high',
        alpha: true,
        powerPreference: 'high-performance',
        depth: true,
        stencil: false,
      }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <Suspense fallback={null}>
        <Scene tier={tier} pointerRef={pointerRef} active={pageVisible} />
      </Suspense>
    </Canvas>
  )
}

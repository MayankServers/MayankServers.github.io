import { Suspense, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Float, MeshDistortMaterial, Sparkles, ContactShadows } from '@react-three/drei'
import { Planet, MetalRing, Asteroids, Starfield } from './PlanetScene.jsx'
import { usePrefersReducedMotion, useIsMobile } from '../../hooks/useEnvironment.js'

function CharacterSilhouette({ reduced }) {
  const ref = useRef()
  useFrame((state) => {
    if (ref.current && !reduced) {
      ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.25) * 0.3
    }
  })
  return (
    <group ref={ref} position={[0, -2.6, 1.4]} scale={1.15}>
      {/* Cloaked figure: body */}
      <mesh position={[0, 0.9, 0]}>
        <coneGeometry args={[0.75, 1.9, 24]} />
        <meshStandardMaterial color="#0b0818" roughness={0.85} metalness={0.2} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 2.1, 0]}>
        <sphereGeometry args={[0.34, 24, 24]} />
        <meshStandardMaterial color="#0b0818" roughness={0.85} metalness={0.2} />
      </mesh>
      {/* Glowing visor */}
      <mesh position={[0, 2.12, 0.24]}>
        <boxGeometry args={[0.44, 0.09, 0.06]} />
        <meshBasicMaterial color="#24a8ff" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.12, 0.6]} color="#24a8ff" intensity={2.4} distance={3} />
      {/* Shoulder trim */}
      <mesh position={[0, 1.55, 0.32]} rotation={[0.2, 0, 0]}>
        <torusGeometry args={[0.42, 0.025, 12, 40]} />
        <meshBasicMaterial color="#8b3dff" toneMapped={false} />
      </mesh>
    </group>
  )
}

function FloatingShards({ reduced }) {
  const shards = useRef([])
  const items = [
    { pos: [3.4, 1.8, -1], size: 0.22, color: '#24a8ff' },
    { pos: [-3.6, -1.2, 0.5], size: 0.16, color: '#8b3dff' },
    { pos: [2.8, -2.2, 1], size: 0.13, color: '#b26bff' },
    { pos: [-2.9, 2.4, -0.5], size: 0.18, color: '#24a8ff' },
  ]
  return (
    <>
      {items.map((it, i) => (
        <Float key={i} speed={1.4 + i * 0.3} rotationIntensity={1.4} floatIntensity={1.8}>
          <mesh
            ref={(el) => (shards.current[i] = el)}
            position={it.pos}
            scale={it.size}
            rotation={[i, i * 0.7, 0]}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color="#1a1a2e"
              roughness={0.1}
              metalness={1}
              emissive={it.color}
              emissiveIntensity={0.9}
            />
          </mesh>
        </Float>
      ))}
    </>
  )
}

function CameraRig({ pointer, reduced }) {
  const { camera } = useThree()
  useFrame(() => {
    if (reduced) return
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.04
    camera.position.y += (-pointer.y * 0.55 - camera.position.y) * 0.04
    camera.lookAt(0, 0, 0)
  })
  return null
}

function SceneContent({ reduced, isMobile }) {
  return (
    <>
      <ambientLight intensity={0.25} />
      <pointLight position={[6, 4, 6]} intensity={40} color="#8b3dff" />
      <pointLight position={[-6, -3, 4]} intensity={25} color="#24a8ff" />
      <pointLight position={[0, 6, -6]} intensity={15} color="#b26bff" />
      <Planet reduced={reduced} />
      <MetalRing reduced={reduced} />
      <Asteroids count={isMobile ? 7 : 14} reduced={reduced} />
      <Starfield count={isMobile ? 400 : 900} />
      <CharacterSilhouette reduced={reduced} />
      <FloatingShards reduced={reduced} />
      <Sparkles count={isMobile ? 40 : 90} scale={[12, 8, 8]} size={2.2} speed={0.25} color="#b26bff" opacity={0.6} />
    </>
  )
}

export default function HeroScene({ pointer }) {
  const reduced = usePrefersReducedMotion()
  const isMobile = useIsMobile()

  return (
    <Canvas
      camera={{ position: [0, 0, 9], fov: isMobile ? 60 : 48 }}
      dpr={[1, isMobile ? 1.3 : 1.8]}
      gl={{ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <Suspense fallback={null}>
        <SceneContent reduced={reduced} isMobile={isMobile} />
        <CameraRig pointer={pointer} reduced={reduced} />
      </Suspense>
    </Canvas>
  )
}

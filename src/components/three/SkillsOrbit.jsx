import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { usePrefersReducedMotion, useIsMobile } from '../../hooks/useEnvironment.js'

function OrbitRing({ radius, tilt, speed, children, reduced }) {
  const ref = useRef()
  useFrame((_, delta) => {
    if (ref.current && !reduced) ref.current.rotation.y += delta * speed
  })
  return (
    <group ref={ref} rotation={[tilt, 0, 0]}>
      {children}
    </group>
  )
}

function TechNode({ angle, radius, y, color, label, onHover }) {
  const pos = useMemo(() => [Math.cos(angle) * radius, y, Math.sin(angle) * radius], [angle, radius, y])
  const ref = useRef()
  useFrame((state, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.6
      const s = 1 + Math.sin(state.clock.elapsedTime * 2 + angle) * 0.06
      ref.current.scale.setScalar(s)
    }
  })
  return (
    <group position={pos}
      onPointerOver={(e) => { e.stopPropagation(); onHover(label); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}
    >
      <mesh ref={ref}>
        <icosahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial color="#12101f" roughness={0.2} metalness={0.95} emissive={color} emissiveIntensity={0.8} />
      </mesh>
      <pointLight color={color} intensity={1.6} distance={2.2} />
    </group>
  )
}

function SkillsCore({ reduced }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current) return
    if (!reduced) ref.current.rotation.y += delta * 0.2
    const s = 1 + Math.sin(state.clock.elapsedTime * 1.2) * 0.05
    ref.current.scale.setScalar(s)
  })
  return (
    <group>
      <mesh ref={ref}>
        <sphereGeometry args={[0.85, 48, 48]} />
        <meshStandardMaterial
          color="#2a1055"
          roughness={0.25}
          metalness={0.9}
          emissive="#8b3dff"
          emissiveIntensity={0.7}
        />
      </mesh>
      <mesh scale={1.18}>
        <sphereGeometry args={[0.85, 32, 32]} />
        <meshBasicMaterial color="#8b3dff" transparent opacity={0.1} side={THREE.BackSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <pointLight color="#8b3dff" intensity={8} distance={7} />
    </group>
  )
}

function Scene({ skills, onHover, reduced, isMobile }) {
  const inner = skills.slice(0, 4)
  const outer = skills.slice(4)
  return (
    <>
      <ambientLight intensity={0.3} />
      <pointLight position={[5, 5, 5]} intensity={30} color="#8b3dff" />
      <pointLight position={[-5, -3, 3]} intensity={18} color="#24a8ff" />
      <SkillsCore reduced={reduced} />
      <OrbitRing radius={2} tilt={0.3} speed={0.35} reduced={reduced}>
        {inner.map((s, i) => (
          <TechNode key={s.name} angle={(i / inner.length) * Math.PI * 2} radius={2} y={0}
            color={s.color} label={s.name} onHover={onHover} />
        ))}
      </OrbitRing>
      <OrbitRing radius={3.1} tilt={-0.45} speed={-0.22} reduced={reduced}>
        {outer.map((s, i) => (
          <TechNode key={s.name} angle={(i / outer.length) * Math.PI * 2 + 0.6} radius={3.1} y={0}
            color={s.color} label={s.name} onHover={onHover} />
        ))}
      </OrbitRing>
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[(() => {
              const n = isMobile ? 250 : 550
              const arr = new Float32Array(n * 3)
              for (let i = 0; i < n * 3; i++) arr[i] = (Math.random() - 0.5) * 18
              return arr
            })(), 3]}
          />
        </bufferGeometry>
        <pointsMaterial size={0.05} color="#8b3dff" transparent opacity={0.5} sizeAttenuation depthWrite={false} />
      </points>
    </>
  )
}

export default function SkillsOrbit({ skills, onHover }) {
  const reduced = usePrefersReducedMotion()
  const isMobile = useIsMobile()
  return (
    <Canvas
      camera={{ position: [0, 1.4, 7], fov: isMobile ? 62 : 50 }}
      dpr={[1, isMobile ? 1.3 : 1.8]}
      gl={{ antialias: !isMobile, alpha: true }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <Suspense fallback={null}>
        <Scene skills={skills} onHover={onHover} reduced={reduced} isMobile={isMobile} />
      </Suspense>
    </Canvas>
  )
}

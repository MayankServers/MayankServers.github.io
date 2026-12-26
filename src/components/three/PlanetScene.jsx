import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export function Planet({ reduced }) {
  const group = useRef()
  const glowRef = useRef()

  useFrame((state, delta) => {
    if (group.current && !reduced) group.current.rotation.y += delta * 0.08
    if (glowRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 0.8) * 0.03
      glowRef.current.scale.setScalar(s)
    }
  })

  return (
    <group ref={group}>
      {/* Main planet body */}
      <mesh>
        <sphereGeometry args={[2, 64, 64]} />
        <meshStandardMaterial
          color="#1a1030"
          roughness={0.35}
          metalness={0.85}
          emissive="#3a1a7a"
          emissiveIntensity={0.45}
        />
      </mesh>
      {/* Surface glow shell */}
      <mesh scale={1.02}>
        <sphereGeometry args={[2, 64, 64]} />
        <meshBasicMaterial color="#8b3dff" transparent opacity={0.12} side={THREE.BackSide} />
      </mesh>
      {/* Atmosphere halo */}
      <mesh ref={glowRef} scale={1.25}>
        <sphereGeometry args={[2, 32, 32]} />
        <meshBasicMaterial
          color="#6a2eff"
          transparent
          opacity={0.14}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* Continent patches */}
      {[-0.8, 0.3, 1.1].map((lat, i) => (
        <mesh key={i} position={[Math.sin(lat * 2.1) * 1.2, lat, Math.cos(lat * 2.1) * 1.2]}>
          <sphereGeometry args={[0.55 - i * 0.08, 24, 24]} />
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

export function MetalRing({ reduced }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current) return
    if (!reduced) {
      ref.current.rotation.z += delta * 0.15
      ref.current.rotation.x = Math.PI / 2.4 + Math.sin(state.clock.elapsedTime * 0.3) * 0.06
    }
  })
  return (
    <group ref={ref} rotation={[Math.PI / 2.4, 0, 0]}>
      <mesh>
        <torusGeometry args={[3.1, 0.09, 24, 128]} />
        <meshStandardMaterial color="#c9c9d8" roughness={0.15} metalness={1} emissive="#24a8ff" emissiveIntensity={0.35} />
      </mesh>
      <mesh rotation={[0, 0, 0.5]} position={[0, 0, 0.18]}>
        <torusGeometry args={[3.35, 0.025, 16, 128]} />
        <meshStandardMaterial color="#8b3dff" roughness={0.3} metalness={0.9} emissive="#8b3dff" emissiveIntensity={1.4} />
      </mesh>
    </group>
  )
}

export function Asteroids({ count = 14, reduced }) {
  const group = useRef()
  const rocks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        pos: [
          Math.cos((i / count) * Math.PI * 2) * (3.6 + Math.random() * 1.6),
          (Math.random() - 0.5) * 2.4,
          Math.sin((i / count) * Math.PI * 2) * (3.6 + Math.random() * 1.6),
        ],
        scale: 0.05 + Math.random() * 0.12,
        speed: 0.05 + Math.random() * 0.15,
        phase: Math.random() * Math.PI * 2,
      })),
    [count]
  )

  useFrame((state, delta) => {
    if (!group.current || reduced) return
    group.current.rotation.y += delta * 0.05
    group.current.children.forEach((child, i) => {
      child.rotation.x += delta * rocks[i].speed
      child.rotation.z += delta * rocks[i].speed * 0.7
      child.position.y = rocks[i].pos[1] + Math.sin(state.clock.elapsedTime * 0.5 + rocks[i].phase) * 0.25
    })
  })

  return (
    <group ref={group}>
      {rocks.map((rock, i) => (
        <mesh key={i} position={rock.pos} scale={rock.scale}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#3d3a52" roughness={0.7} metalness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

export function Starfield({ count = 900 }) {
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

  useFrame((state, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.008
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

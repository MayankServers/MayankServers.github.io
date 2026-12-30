import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Miniature Shinkai scout drone that glides smoothly toward the cursor and banks into turns.
export default function CompanionDrone({ pointerRef, active }) {
  const groupRef = useRef()
  const ringRef = useRef()
  const pos = useRef(new THREE.Vector3(2.2, 2.5, 1.5))

  useFrame((state, delta) => {
    if (!groupRef.current || !active) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const px = pointerRef?.current?.x || 0
    const py = pointerRef?.current?.y || 0

    const targetX = 0.85 + px * 3.8 + Math.sin(t * 0.7) * 0.35
    const targetY = 2.95 - py * 1.45 + Math.sin(t * 1.4) * 0.18
    const targetZ = 1.2 + Math.cos(t * 0.5) * 0.35

    const prevX = pos.current.x
    pos.current.x = THREE.MathUtils.damp(pos.current.x, targetX, 3.0, dt)
    pos.current.y = THREE.MathUtils.damp(pos.current.y, targetY, 3.0, dt)
    pos.current.z = THREE.MathUtils.damp(pos.current.z, targetZ, 2.5, dt)

    const vx = (pos.current.x - prevX) / Math.max(dt, 0.001)
    groupRef.current.position.copy(pos.current)
    groupRef.current.rotation.z = THREE.MathUtils.clamp(-vx * 0.08, -0.4, 0.4)
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, px * 0.45 - 0.2, 4, dt)
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, py * 0.18 + 0.08, 4, dt)

    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 1.8
    }
  })

  return (
    <group ref={groupRef} position={[0.85, 2.95, 1.2]} scale={0.56}>
      {/* Sleek ivory-slate chassis */}
      <mesh castShadow>
        <sphereGeometry args={[0.32, 24, 18]} />
        <meshStandardMaterial color="#b9c6da" roughness={0.28} metalness={0.68} />
      </mesh>
      {/* Side wing stabilizers */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[0.92, 0.08, 0.28]} />
        <meshStandardMaterial color="#182334" roughness={0.4} metalness={0.82} />
      </mesh>
      {/* Dark camera visor bezel */}
      <mesh position={[0, 0.02, 0.22]}>
        <boxGeometry args={[0.48, 0.2, 0.16]} />
        <meshStandardMaterial color="#0b121e" roughness={0.25} metalness={0.9} />
      </mesh>
      {/* Warm tungsten scout lens (HDR bloom) */}
      <mesh position={[0, 0.02, 0.305]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.065, 0.065, 0.02, 16]} />
        <meshBasicMaterial color={[2.2, 1.45, 0.65]} toneMapped={false} />
      </mesh>
      {/* Outer cyan aperture ring */}
      <mesh position={[0, 0.02, 0.312]}>
        <torusGeometry args={[0.082, 0.012, 8, 24]} />
        <meshBasicMaterial color={[0.42, 1.45, 2.0]} toneMapped={false} />
      </mesh>
      {/* Coral top fin beacon */}
      <mesh position={[0, 0.32, -0.05]}>
        <boxGeometry args={[0.04, 0.15, 0.18]} />
        <meshBasicMaterial color={[2.0, 0.52, 0.28]} toneMapped={false} />
      </mesh>
      {/* Spinning hover halo */}
      <mesh ref={ringRef} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.02, 8, 36]} />
        <meshBasicMaterial color={[0.42, 1.42, 1.95]} toneMapped={false} />
      </mesh>
      <pointLight position={[0, -0.1, 0.55]} color="#ffd180" intensity={3.8} distance={5.5} decay={2} />
    </group>
  )
}

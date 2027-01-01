import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// Miniature Shinkai scout drone that glides smoothly toward the cursor, banks into turns,
// and casts a soft dynamic spotlight across the rooftop floor and props.
export default function CompanionDrone({ pointerRef, active, inspectVending = false }) {
  const { scene } = useThree()
  const groupRef = useRef()
  const ringRef = useRef()
  const spotRef = useRef()
  const coneRef = useRef()
  const pos = useRef(new THREE.Vector3(1.6, 2.75, 1.3))
  const targetPos = useRef(new THREE.Vector3(1.6, 0.0, -2.5))

  const spotTarget = useMemo(() => {
    const obj = new THREE.Object3D()
    obj.position.set(1.6, 0, -2.5)
    return obj
  }, [])

  useEffect(() => {
    scene.add(spotTarget)
    if (spotRef.current) {
      spotRef.current.target = spotTarget
    }
    return () => {
      scene.remove(spotTarget)
    }
  }, [scene, spotTarget])

  useFrame((state, delta) => {
    if (!groupRef.current || !active) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const px = pointerRef?.current?.x || 0
    const py = pointerRef?.current?.y || 0

    const targetX = inspectVending ? 5.6 + Math.sin(t * 0.7) * 0.25 : 0.85 + px * 3.8 + Math.sin(t * 0.7) * 0.35
    const targetY = inspectVending ? 2.65 + Math.sin(t * 1.4) * 0.12 : 2.95 - py * 1.45 + Math.sin(t * 1.4) * 0.18
    const targetZ = inspectVending ? -5.0 + Math.cos(t * 0.6) * 0.2 : 1.2 + Math.cos(t * 0.5) * 0.35

    const prevX = pos.current.x
    pos.current.x = THREE.MathUtils.damp(pos.current.x, targetX, 3.0, dt)
    pos.current.y = THREE.MathUtils.damp(pos.current.y, targetY, 3.0, dt)
    pos.current.z = THREE.MathUtils.damp(pos.current.z, targetZ, 2.5, dt)

    const vx = (pos.current.x - prevX) / Math.max(dt, 0.001)
    groupRef.current.position.copy(pos.current)
    groupRef.current.rotation.z = THREE.MathUtils.clamp(-vx * 0.08, -0.4, 0.4)
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, px * 0.45 - 0.2, 4, dt)
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, py * 0.18 + 0.08, 4, dt)

    // Sweep spotlight target across rooftop tar-gravel, cables, grates, and props
    const groundX = THREE.MathUtils.clamp(pos.current.x + px * 2.4, -9.5, 9.5)
    const groundZ = THREE.MathUtils.clamp(-2.4 - py * 3.4, -8.5, 2.2)
    targetPos.current.x = THREE.MathUtils.damp(targetPos.current.x, groundX, 4.5, dt)
    targetPos.current.z = THREE.MathUtils.damp(targetPos.current.z, groundZ, 4.5, dt)
    spotTarget.position.set(targetPos.current.x, 0.0, targetPos.current.z)

    // Align subtle volumetric cone toward the ground target
    if (coneRef.current) {
      const dx = targetPos.current.x - pos.current.x
      const dy = -pos.current.y
      const dz = targetPos.current.z - pos.current.z
      const dist = Math.min(Math.hypot(dx, dy, dz), 6.2)
      coneRef.current.scale.set(1, dist / 4.2, 1)
      coneRef.current.lookAt(targetPos.current.x, 0.0, targetPos.current.z)
      coneRef.current.rotateX(Math.PI / 2)
    }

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
      {/* Warm tungsten scout lens (restrained HDR so Bloom stays crisp) */}
      <mesh position={[0, 0.02, 0.305]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.065, 0.065, 0.02, 16]} />
        <meshBasicMaterial color={[1.55, 1.15, 0.58]} toneMapped={false} />
      </mesh>
      {/* Outer cyan aperture ring */}
      <mesh position={[0, 0.02, 0.312]}>
        <torusGeometry args={[0.082, 0.012, 8, 24]} />
        <meshBasicMaterial color={[0.42, 1.25, 1.65]} toneMapped={false} />
      </mesh>
      {/* Coral top fin beacon */}
      <mesh position={[0, 0.32, -0.05]}>
        <boxGeometry args={[0.04, 0.15, 0.18]} />
        <meshBasicMaterial color={[1.65, 0.46, 0.26]} toneMapped={false} />
      </mesh>
      {/* Spinning hover halo */}
      <mesh ref={ringRef} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.02, 8, 36]} />
        <meshBasicMaterial color={[0.42, 1.2, 1.6]} toneMapped={false} />
      </mesh>
      {/* Soft chassis fill + dynamic rooftop spotlight */}
      <pointLight position={[0, -0.1, 0.55]} color="#ffd180" intensity={1.8} distance={4.5} decay={2} />
      <spotLight
        ref={spotRef}
        position={[0, -0.12, 0.28]}
        color="#ffe2ad"
        intensity={14.5}
        distance={14}
        angle={0.56}
        penumbra={0.78}
        decay={1.6}
      />
      {/* Faint volumetric scout cone */}
      <group ref={coneRef} position={[0, -0.08, 0.22]}>
        <mesh position={[0, -2.1, 0]}>
          <coneGeometry args={[1.6, 4.2, 20, 1, true]} />
          <meshBasicMaterial
            color="#ffdca0"
            transparent
            opacity={0.018}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  )
}

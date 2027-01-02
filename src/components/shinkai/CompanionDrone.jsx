import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// Miniature Shinkai scout drone that glides smoothly toward the cursor, banks into turns,
// publishes live telemetry & spotlight coords, and supports interactive Drone POV.
export default function CompanionDrone({
  pointerRef,
  active,
  activeInspect = null,
  tourActive = false,
  dronePov = false,
  cameraFxRef,
}) {
  const { scene } = useThree()
  const groupRef = useRef()
  const ringRef = useRef()
  const spotRef = useRef()
  const coneRef = useRef()
  const pos = useRef(new THREE.Vector3(-1.15, 3.65, -0.4))
  const targetPos = useRef(new THREE.Vector3(-1.15, 0.0, -2.5))

  const spotTarget = useMemo(() => {
    const obj = new THREE.Object3D()
    obj.position.set(-1.15, 0, -2.5)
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

    let targetX = -1.15 + px * 3.8 + Math.sin(t * 0.7) * 0.30
    let targetY = 3.65 - py * 1.45 + Math.sin(t * 1.4) * 0.16
    let targetZ = -0.4 + Math.cos(t * 0.5) * 0.30
    let spotAimX = targetX + px * 2.4
    let spotAimY = 0.0
    let spotAimZ = -2.4 - py * 3.4

    if (dronePov) {
      // Smooth interactive steering across the rooftop deck so user can sweep spotlight over discoveries
      targetX = px * 5.6 + Math.sin(t * 0.38) * 1.35
      targetY = 2.85 - py * 0.95 + Math.sin(t * 1.15) * 0.16
      targetZ = -1.6 + py * 1.4 + Math.cos(t * 0.31) * 1.25
      spotAimX = targetX + px * 2.1
      spotAimY = 0.0
      spotAimZ = targetZ - 3.6 + py * 1.1
    } else if (activeInspect === 'vending') {
      targetX = 5.6 + Math.sin(t * 0.7) * 0.25
      targetY = 2.65 + Math.sin(t * 1.4) * 0.12
      targetZ = -5.0 + Math.cos(t * 0.6) * 0.2
      spotAimX = 7.4
      spotAimY = 0.8
      spotAimZ = -6.2
    } else if (activeInspect === 'devlab') {
      targetX = -0.85 + Math.sin(t * 0.65) * 0.18
      targetY = 3.85 + Math.sin(t * 1.3) * 0.12
      targetZ = -7.6 + Math.cos(t * 0.55) * 0.16
      spotAimX = 1.55
      spotAimY = 2.8
      spotAimZ = -9.85
    } else if (activeInspect === 'anime') {
      targetX = 8.05 + Math.sin(t * 0.65) * 0.18
      targetY = 3.75 + Math.sin(t * 1.3) * 0.12
      targetZ = -7.2 + Math.cos(t * 0.55) * 0.16
      spotAimX = 5.55
      spotAimY = 2.7
      spotAimZ = -9.25
    } else if (tourActive) {
      targetX = -0.95 + Math.sin(t * 0.45) * 0.55
      targetY = 3.45 + Math.sin(t * 0.9) * 0.22
      targetZ = -4.2 + Math.cos(t * 0.4) * 0.45
      spotAimX = targetX + Math.sin(t * 0.6) * 1.4
      spotAimZ = -6.2
    }

    // Enforce safe rooftop bounds so the drone never clips props, parapet, kiosk, or floor
    targetX = THREE.MathUtils.clamp(targetX, -5.8, 6.2)
    targetY = THREE.MathUtils.clamp(targetY, 1.75, 5.4)
    targetZ = THREE.MathUtils.clamp(targetZ, -8.8, 2.2)

    const prevX = pos.current.x
    const prevY = pos.current.y
    const prevZ = pos.current.z
    pos.current.x = THREE.MathUtils.damp(pos.current.x, targetX, dronePov ? 2.6 : 3.0, dt)
    pos.current.y = THREE.MathUtils.damp(pos.current.y, targetY, dronePov ? 2.6 : 3.0, dt)
    pos.current.z = THREE.MathUtils.damp(pos.current.z, targetZ, dronePov ? 2.2 : 2.5, dt)

    const vx = (pos.current.x - prevX) / Math.max(dt, 0.001)
    const vy = (pos.current.y - prevY) / Math.max(dt, 0.001)
    const vz = (pos.current.z - prevZ) / Math.max(dt, 0.001)
    const speed = Math.hypot(vx, vy, vz)

    groupRef.current.position.copy(pos.current)
    const bankZ = THREE.MathUtils.clamp(-vx * 0.08, -0.4, 0.4)
    groupRef.current.rotation.z = bankZ
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, px * 0.45 - 0.12, 4, dt)
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, py * 0.18 + 0.08, 4, dt)

    // Sweep spotlight target across rooftop tar-gravel, cables, grates, and hidden discoveries
    const groundX = THREE.MathUtils.clamp(spotAimX, -9.5, 9.5)
    const groundZ = THREE.MathUtils.clamp(spotAimZ, -10.0, 2.2)
    targetPos.current.x = THREE.MathUtils.damp(targetPos.current.x, groundX, 4.5, dt)
    targetPos.current.y = THREE.MathUtils.damp(targetPos.current.y, spotAimY, 4.5, dt)
    targetPos.current.z = THREE.MathUtils.damp(targetPos.current.z, groundZ, 4.5, dt)
    spotTarget.position.set(targetPos.current.x, targetPos.current.y, targetPos.current.z)

    // Share live drone pose & spotlight coordinates with CameraRig, RooftopDiscoveries & HUD
    if (cameraFxRef?.current) {
      const fx = cameraFxRef.current
      fx.droneX = pos.current.x
      fx.droneY = pos.current.y
      fx.droneZ = pos.current.z
      fx.droneRotY = groupRef.current.rotation.y
      fx.droneRotZ = bankZ
      fx.droneAlt = pos.current.y
      fx.droneSpeed = speed
      fx.droneSpotX = targetPos.current.x
      fx.droneSpotY = targetPos.current.y
      fx.droneSpotZ = targetPos.current.z
    }

    // Align subtle volumetric cone toward the ground target
    if (coneRef.current) {
      const dx = targetPos.current.x - pos.current.x
      const dy = -pos.current.y
      const dz = targetPos.current.z - pos.current.z
      const dist = Math.min(Math.hypot(dx, dy, dz), 6.2)
      coneRef.current.scale.set(1, dist / 4.2, 1)
      coneRef.current.lookAt(targetPos.current.x, targetPos.current.y, targetPos.current.z)
      coneRef.current.rotateX(-Math.PI / 2)
    }

    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 1.8
    }
  })

  return (
    <group ref={groupRef} position={[-1.15, 3.65, -0.4]} scale={0.54}>
      {/* Sleek dark gunmetal-slate chassis */}
      <mesh castShadow>
        <sphereGeometry args={[0.32, 24, 18]} />
        <meshStandardMaterial color="#3c4866" roughness={0.28} metalness={0.82} />
      </mesh>
      {/* Side wing stabilizers */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[0.92, 0.08, 0.28]} />
        <meshStandardMaterial color="#12172b" roughness={0.34} metalness={0.86} />
      </mesh>
      {/* Dark camera visor bezel */}
      <mesh position={[0, 0.02, 0.22]}>
        <boxGeometry args={[0.48, 0.2, 0.16]} />
        <meshStandardMaterial color="#090d1e" roughness={0.2} metalness={0.92} />
      </mesh>
      {/* Electric cyan central scout eye lens */}
      <mesh position={[0, 0.02, 0.305]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.068, 0.068, 0.022, 16]} />
        <meshBasicMaterial color={[0.08, 1.45, 1.95]} toneMapped={false} />
      </mesh>
      {/* Outer neon-blue aperture ring */}
      <mesh position={[0, 0.02, 0.312]}>
        <torusGeometry args={[0.092, 0.013, 8, 24]} />
        <meshBasicMaterial color={[0.10, 0.72, 1.75]} toneMapped={false} />
      </mesh>
      {/* Hot magenta top fin beacon */}
      <mesh position={[0, 0.32, -0.05]}>
        <boxGeometry args={[0.04, 0.15, 0.18]} />
        <meshBasicMaterial color={[1.65, 0.22, 1.35]} toneMapped={false} />
      </mesh>
      {/* Crisp glowing electric cyan hover ring halo */}
      <mesh ref={ringRef} position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.50, 0.022, 10, 40]} />
        <meshBasicMaterial color={[0.0, 1.45, 1.95]} toneMapped={false} />
      </mesh>
      {/* Subtle cyan chassis fill + dynamic rooftop spotlight */}
      <pointLight position={[0, -0.1, 0.55]} color="#00e5ff" intensity={1.6} distance={4.0} decay={2} />
      <spotLight
        ref={spotRef}
        position={[0, -0.12, 0.28]}
        color="#67d5ff"
        intensity={14.5}
        distance={14}
        angle={0.56}
        penumbra={0.78}
        decay={1.6}
      />
      {/* Controlled cyan-white volumetric scout beam illuminating rooftop discoveries */}
      <group ref={coneRef} position={[0, -0.08, 0.22]}>
        <mesh position={[0, -2.1, 0]}>
          <coneGeometry args={[1.45, 4.2, 20, 1, true]} />
          <meshBasicMaterial
            color="#a8f0ff"
            transparent
            opacity={dronePov ? 0.085 : 0.042}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  )
}

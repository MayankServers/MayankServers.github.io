import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Ambient atmospheric sky motion:
 * - Soft sweeping skyline searchlights
 * - Distant banking birds (hidden in storm)
 * - Believable distant flying vehicles (AV spinners) with port-red / starboard-green nav lights,
 *   forward warm headlights & subtle ruby tail thrusters
 * - High-altitude aircraft navigation lights with periodic anti-collision strobes
 * - Slow-blinking skyscraper aviation beacons & radio tower telemetry pulses
 */
export default function SkyAnimations({ quality = 'high', weather }) {
  const beamARef = useRef()
  const beamBRef = useRef()
  const birdsRef = useRef()
  const strobesRef = useRef()
  const pulsesRef = useRef()
  const flyersRef = useRef()
  const aircraftRef = useRef()

  const birds = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        offset: i * 1.25,
        y: 6.4 + (i % 3) * 1.35,
        z: -18 - (i % 3) * 3.8,
        speed: 0.78 + (i % 3) * 0.14,
        flapSpeed: 6.2 + (i % 3) * 1.1,
      })),
    []
  )

  const strobePositions = useMemo(
    () => [
      [-18, 17.5, -31],
      [-9.5, 13.8, -33],
      [11.8, 15.2, -32],
      [21, 18.8, -29],
      [-28, 19.6, -27],
      [28, 16.5, -26],
    ],
    []
  )

  // Separated lanes for believable distant flying vehicles (small realistic scale & calm speed)
  const flyingVehicles = useMemo(
    () => [
      { dir: 1, y: 7.2, z: -26, speed: 0.048, phase: 0.12, scale: 0.34 },
      { dir: -1, y: 9.4, z: -34, speed: 0.039, phase: 0.64, scale: 0.30 },
      { dir: 1, y: 11.8, z: -42, speed: 0.034, phase: 0.38, scale: 0.28 },
      { dir: -1, y: 13.5, z: -48, speed: 0.029, phase: 0.85, scale: 0.26 },
      { dir: 1, y: 15.8, z: -56, speed: 0.024, phase: 0.52, scale: 0.24 },
      ...(quality === 'high'
        ? [{ dir: -1, y: 8.2, z: -31, speed: 0.044, phase: 0.26, scale: 0.32 }]
        : []),
    ],
    [quality]
  )

  // High-altitude distant aircraft crossing smoothly above the skyline with red/green/white nav strobes
  const aircraft = useMemo(
    () => [
      { dir: 1, y: 23.5, z: -64, speed: 0.015, phase: 0.28 },
      { dir: -1, y: 27.0, z: -72, speed: 0.012, phase: 0.74 },
    ],
    []
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime

    // Sweeping soft skyline searchlights blended gently into deep-blue dusk fog
    if (beamARef.current) {
      beamARef.current.rotation.z = Math.sin(t * 0.24) * 0.44 - 0.18
      beamARef.current.children[0].material.opacity = weather === 'storm' ? 0.048 : 0.022
    }
    if (beamBRef.current) {
      beamBRef.current.rotation.z = Math.sin(t * 0.19 + 2.2) * 0.40 + 0.22
      beamBRef.current.children[0].material.opacity = weather === 'storm' ? 0.044 : 0.018
    }

    // Flapping distant birds gliding left-to-right across the sunset valley
    if (birdsRef.current) {
      birdsRef.current.children.forEach((bird, i) => {
        const b = birds[i]
        const cycle = (t * 0.052 * b.speed + b.offset * 0.11) % 1
        bird.position.set(
          -28 + cycle * 56,
          b.y + Math.sin(t * 1.15 + b.offset) * 0.5,
          b.z
        )
        const flap = Math.sin(t * b.flapSpeed + b.offset) * 0.55
        bird.children[0].rotation.z = 0.25 + flap
        bird.children[1].rotation.z = -0.25 - flap
        bird.visible = weather !== 'storm'
      })
    }

    // Distant flying vehicles (AV spinners) cruising calmly along skyline corridors
    if (flyersRef.current) {
      flyersRef.current.children.forEach((craft, i) => {
        const v = flyingVehicles[i]
        if (!v) return
        const p = (t * v.speed + v.phase) % 1
        const x = (-58 + p * 116) * v.dir
        craft.position.set(x, v.y + Math.sin(t * 0.9 + i * 2.1) * 0.22, v.z)
        craft.rotation.y = v.dir > 0 ? 0 : Math.PI
        craft.rotation.z = Math.cos(t * 0.9 + i * 2.1) * 0.03
        // Subtle periodic strobe on top anti-collision light
        const strobe = craft.children[5]
        if (strobe) {
          const pulse = Math.pow(Math.max(0, Math.sin(t * 3.8 + i * 1.7)), 12)
          strobe.scale.setScalar(0.5 + pulse * 0.9)
        }
      })
    }

    // High-altitude aircraft navigation lights
    if (aircraftRef.current) {
      aircraftRef.current.children.forEach((ac, i) => {
        const a = aircraft[i]
        const p = (t * a.speed + a.phase) % 1
        ac.position.set((-68 + p * 136) * a.dir, a.y, a.z)
        ac.rotation.y = a.dir > 0 ? 0 : Math.PI
        const strobe = ac.children[2]
        if (strobe) {
          const blink = Math.pow(Math.max(0, Math.sin(t * 2.6 + i * 2.9)), 16)
          strobe.scale.setScalar(0.4 + blink * 1.45)
        }
      })
    }

    // Slow-blinking red skyscraper aviation warning lights
    if (strobesRef.current) {
      strobesRef.current.children.forEach((mesh, i) => {
        const phase = t * 0.92 + i * 1.37
        const blink = Math.pow(Math.max(0, Math.sin(phase)), 8)
        mesh.material.opacity = 0.16 + blink * 0.84
        mesh.scale.setScalar(0.75 + blink * 0.68)
      })
    }

    // Glowing data packets climbing up the left radio tower toward its beacon
    if (pulsesRef.current) {
      pulsesRef.current.children.forEach((mesh, i) => {
        const p = (t * 0.34 + i * 0.33) % 1
        mesh.position.y = 3.9 + p * 8.1
        const ringScale = 1 - p * 0.65
        mesh.scale.set(ringScale, ringScale, ringScale)
        mesh.material.opacity = Math.sin(p * Math.PI) * 0.58
      })
    }
  })

  return (
    <group>
      {/* Sweeping skyline volumetric light cones */}
      <group ref={beamARef} position={[-11, -1, -34]}>
        <mesh position={[0, 14, 0]}>
          <coneGeometry args={[3.4, 28, 20, 1, true]} />
          <meshBasicMaterial
            color="#ffd180"
            transparent
            opacity={0.022}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
      <group ref={beamBRef} position={[12.5, -1, -35]}>
        <mesh position={[0, 14, 0]}>
          <coneGeometry args={[3.1, 28, 20, 1, true]} />
          <meshBasicMaterial
            color="#67d5ff"
            transparent
            opacity={0.018}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* Distant banking dusk bird silhouettes */}
      <group ref={birdsRef}>
        {birds.map((_, i) => (
          <group key={i} scale={0.76}>
            <mesh position={[-0.18, 0, 0]}>
              <boxGeometry args={[0.38, 0.032, 0.06]} />
              <meshBasicMaterial color="#0b111b" />
            </mesh>
            <mesh position={[0.18, 0, 0]}>
              <boxGeometry args={[0.38, 0.032, 0.06]} />
              <meshBasicMaterial color="#0b111b" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Distant flying vehicles (AV spinners) with port-red / starboard-green nav lights & tail thrusters */}
      <group ref={flyersRef}>
        {flyingVehicles.map((v, i) => (
          <group key={i} scale={v.scale}>
            {/* Fuselage */}
            <mesh>
              <boxGeometry args={[2.1, 0.48, 0.92]} />
              <meshBasicMaterial color="#101828" />
            </mesh>
            {/* Port red wingtip navigation light */}
            <mesh position={[-0.1, 0, -0.58]}>
              <sphereGeometry args={[0.12, 6, 6]} />
              <meshBasicMaterial color={[1.8, 0.25, 0.18]} toneMapped={false} />
            </mesh>
            {/* Starboard green wingtip navigation light */}
            <mesh position={[-0.1, 0, 0.58]}>
              <sphereGeometry args={[0.12, 6, 6]} />
              <meshBasicMaterial color={[0.25, 1.65, 0.55]} toneMapped={false} />
            </mesh>
            {/* Forward warm headlight */}
            <mesh position={[1.1, -0.04, 0]}>
              <sphereGeometry args={[0.14, 6, 6]} />
              <meshBasicMaterial color={[1.9, 1.65, 1.25]} toneMapped={false} />
            </mesh>
            {/* Rear twin ruby thruster glow */}
            <mesh position={[-1.25, 0, 0]}>
              <boxGeometry args={[0.62, 0.12, 0.46]} />
              <meshBasicMaterial color={[1.7, 0.36, 0.24]} toneMapped={false} />
            </mesh>
            {/* Top anti-collision white strobe */}
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.10, 6, 6]} />
              <meshBasicMaterial color={[1.8, 1.9, 2.2]} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* High-altitude distant aircraft navigation lights */}
      <group ref={aircraftRef}>
        {aircraft.map((_, i) => (
          <group key={i}>
            <mesh position={[0, 0, -0.45]}>
              <sphereGeometry args={[0.12, 6, 6]} />
              <meshBasicMaterial color={[1.9, 0.25, 0.2]} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, 0.45]}>
              <sphereGeometry args={[0.12, 6, 6]} />
              <meshBasicMaterial color={[0.25, 1.7, 0.55]} toneMapped={false} />
            </mesh>
            <mesh position={[-0.25, 0.14, 0]}>
              <sphereGeometry args={[0.13, 6, 6]} />
              <meshBasicMaterial color={[2.0, 2.0, 2.2]} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Slow-blinking red aviation warning beacons on distant skyscrapers */}
      <group ref={strobesRef}>
        {strobePositions.map((pos, i) => (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.2, 10, 10]} />
            <meshBasicMaterial
              color={[1.9, 0.22, 0.14]}
              transparent
              opacity={0.6}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* Climbing broadcast signal pulse rings up the radio tower */}
      <group ref={pulsesRef} position={[-8.4, 0, -5.8]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.56, 0.025, 6, 22]} />
            <meshBasicMaterial
              color={i === 1 ? [0.42, 1.32, 1.8] : [1.8, 0.62, 0.34]}
              transparent
              opacity={0.5}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}

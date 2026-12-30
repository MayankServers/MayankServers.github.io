import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Extra Shinkai dusk ambient animations: sweeping skyline searchlights,
// distant banking birds with flapping wings, blinking aircraft strobes, and tower data pulses.
export default function SkyAnimations({ weather }) {
  const beamARef = useRef()
  const beamBRef = useRef()
  const birdsRef = useRef()
  const strobesRef = useRef()
  const pulsesRef = useRef()

  const birds = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        offset: i * 1.15,
        y: 6.2 + (i % 3) * 1.35,
        z: -16 - (i % 4) * 3.2,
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

  useFrame((state) => {
    const t = state.clock.elapsedTime

    // Sweeping soft skyline searchlights blended gently into #071018 atmospheric fog
    if (beamARef.current) {
      beamARef.current.rotation.z = Math.sin(t * 0.24) * 0.48 - 0.18
      beamARef.current.children[0].material.opacity = weather === 'storm' ? 0.055 : 0.025
    }
    if (beamBRef.current) {
      beamBRef.current.rotation.z = Math.sin(t * 0.19 + 2.2) * 0.42 + 0.22
      beamBRef.current.children[0].material.opacity = weather === 'storm' ? 0.05 : 0.022
    }

    // Flapping distant birds gliding left-to-right across the sunset valley
    if (birdsRef.current) {
      birdsRef.current.children.forEach((bird, i) => {
        const b = birds[i]
        const cycle = (t * 0.055 * b.speed + b.offset * 0.11) % 1
        bird.position.set(
          -28 + cycle * 56,
          b.y + Math.sin(t * 1.2 + b.offset) * 0.55,
          b.z
        )
        const flap = Math.sin(t * b.flapSpeed + b.offset) * 0.58
        bird.children[0].rotation.z = 0.25 + flap
        bird.children[1].rotation.z = -0.25 - flap
        bird.visible = weather !== 'storm'
      })
    }

    // Out-of-phase blinking skyscraper aviation strobes
    if (strobesRef.current) {
      strobesRef.current.children.forEach((mesh, i) => {
        const blink = Math.pow(Math.max(0, Math.sin(t * 2.1 + i * 1.7)), 6)
        mesh.material.opacity = 0.2 + blink * 0.8
        mesh.scale.setScalar(0.85 + blink * 0.55)
      })
    }

    // Glowing data packets climbing up the left radio tower toward its beacon
    if (pulsesRef.current) {
      pulsesRef.current.children.forEach((mesh, i) => {
        const p = (t * 0.36 + i * 0.33) % 1
        mesh.position.y = 3.9 + p * 8.1
        const ringScale = 1 - p * 0.65
        mesh.scale.set(ringScale, ringScale, ringScale)
        mesh.material.opacity = Math.sin(p * Math.PI) * 0.78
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
            opacity={0.025}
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
            opacity={0.022}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* Distant Shinkai dusk bird silhouettes */}
      <group ref={birdsRef}>
        {birds.map((_, i) => (
          <group key={i} scale={0.78}>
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

      {/* Blinking aircraft warning strobes (HDR linear values for crisp selective bloom) */}
      <group ref={strobesRef}>
        {strobePositions.map((pos, i) => (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshBasicMaterial
              color={i % 2 === 0 ? [2.2, 0.35, 0.2] : [2.1, 1.35, 0.45]}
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
            <torusGeometry args={[0.56, 0.028, 6, 22]} />
            <meshBasicMaterial
              color={i === 1 ? [0.45, 1.45, 2.0] : [2.0, 0.65, 0.35]}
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

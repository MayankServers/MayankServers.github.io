import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skylineWindowVertexShader, skylineWindowFragmentShader } from './shaders/skylineWindowShader.js'

const TOWER_COUNT = 78
const TRAFFIC_COUNT = 54

export default function SkylineAndTrain({ weather, fogColor, lightningRef }) {
  const towersRef = useRef()
  const trafficRef = useRef()
  const trainRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmpFogColor = useMemo(() => new THREE.Color(fogColor), [])
  const headlightColor = useMemo(() => new THREE.Color('#ffe7bd'), [])
  const taillightColor = useMemo(() => new THREE.Color('#ff6f59'), [])

  const towerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: 0.0125 },
    }),
    [fogColor]
  )

  const { towerData, towerColors } = useMemo(() => {
    const data = []
    const colors = new Float32Array(TOWER_COUNT * 3)
    const palette = [
      new THREE.Color('#18243a'),
      new THREE.Color('#1f2d47'),
      new THREE.Color('#25314d'),
      new THREE.Color('#1a2538'),
    ]
    let seed = 4219
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }

    for (let i = 0; i < TOWER_COUNT; i += 1) {
      const spread = (i / TOWER_COUNT) * Math.PI * 1.15 - Math.PI * 0.575
      const radius = 30 + rand() * 38 + (i % 3) * 8
      const x = Math.sin(spread) * radius * 1.28
      const z = -Math.cos(spread) * radius - 10
      const w = 2.8 + rand() * 4.8
      const d = 2.8 + rand() * 4.8
      const valley = Math.min(1, Math.abs(spread) / 0.42)
      const h = (8 + rand() * 14) + valley * (8 + rand() * 18)
      data.push({ x, z, w, h, d, y: h / 2 - 12 })
      const c = palette[Math.floor(rand() * palette.length)]
      c.toArray(colors, i * 3)
    }
    return { towerData: data, towerColors: colors }
  }, [])

  const trafficData = useMemo(() => {
    let seed = 9001
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    return Array.from({ length: TRAFFIC_COUNT }, () => {
      const dir = rand() > 0.5 ? 1 : -1
      return {
        x: (rand() - 0.5) * 110,
        y: -0.5 + rand() * 8.5,
        z: -24 - rand() * 10,
        speed: (3.2 + rand() * 5.2) * dir,
        len: 0.45 + rand() * 0.65,
        dir,
      }
    })
  }, [])

  useEffect(() => {
    if (!towersRef.current) return
    towerData.forEach((tw, i) => {
      dummy.position.set(tw.x, tw.y, tw.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(tw.w, tw.h, tw.d)
      dummy.updateMatrix()
      towersRef.current.setMatrixAt(i, dummy.matrix)
    })
    towersRef.current.instanceMatrix.needsUpdate = true
    towersRef.current.geometry.setAttribute(
      'aTowerColor',
      new THREE.InstancedBufferAttribute(towerColors, 3)
    )
  }, [towerData, towerColors, dummy])

  useEffect(() => {
    if (!trafficRef.current) return
    for (let i = 0; i < TRAFFIC_COUNT; i += 1) {
      trafficRef.current.setColorAt(i, trafficData[i].dir > 0 ? headlightColor : taillightColor)
    }
    if (trafficRef.current.instanceColor) trafficRef.current.instanceColor.needsUpdate = true
  }, [trafficData, headlightColor, taillightColor])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    towerUniforms.uTime.value = t
    towerUniforms.uStorm.value = THREE.MathUtils.lerp(
      towerUniforms.uStorm.value,
      weather === 'storm' ? 1.0 : 0.0,
      0.04
    )
    towerUniforms.uDrizzle.value = THREE.MathUtils.lerp(
      towerUniforms.uDrizzle.value,
      weather === 'drizzle' ? 1.0 : 0.0,
      0.04
    )
    towerUniforms.uLightning.value = lightningRef?.current || 0
    tmpFogColor.set(fogColor)
    towerUniforms.uFogColor.value.lerp(tmpFogColor, 0.05)

    // Move flying traffic light streaks (zero allocations per frame)
    if (trafficRef.current) {
      for (let i = 0; i < TRAFFIC_COUNT; i += 1) {
        const car = trafficData[i]
        car.x += car.speed * dt
        if (car.x > 58) car.x = -58
        if (car.x < -58) car.x = 58
        dummy.position.set(car.x, car.y, car.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(car.len, 0.075, 0.075)
        dummy.updateMatrix()
        trafficRef.current.setMatrixAt(i, dummy.matrix)
      }
      trafficRef.current.instanceMatrix.needsUpdate = true
    }

    if (trainRef.current) {
      const cycle = (t * 0.068) % 1
      trainRef.current.position.x = -58 + cycle * 116
    }
  })

  return (
    <group>
      {/* Curved instanced skyline with custom window shader */}
      <instancedMesh ref={towersRef} args={[null, null, TOWER_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <shaderMaterial
          vertexShader={skylineWindowVertexShader}
          fragmentShader={skylineWindowFragmentShader}
          uniforms={towerUniforms}
        />
      </instancedMesh>

      {/* Elevated rail viaduct spanning the dusk horizon */}
      <group position={[0, 1.4, -27]}>
        <mesh>
          <boxGeometry args={[106, 0.65, 1.8]} />
          <meshStandardMaterial color="#1d283f" roughness={0.8} metalness={0.45} />
        </mesh>
        {/* Warm rail edge guide strip */}
        <mesh position={[0, 0.34, 0.91]}>
          <boxGeometry args={[106, 0.06, 0.06]} />
          <meshBasicMaterial color="#ffd180" toneMapped={false} />
        </mesh>
        {[-38, -22, -6, 10, 26, 42].map((px) => (
          <mesh key={px} position={[px, -8.5, 0]}>
            <boxGeometry args={[1.15, 17, 1.3]} />
            <meshStandardMaterial color="#192338" roughness={0.85} metalness={0.3} />
          </mesh>
        ))}

        {/* Animated sky-train (7 cars) */}
        <group ref={trainRef} position={[-20, 0.85, 0]}>
          {Array.from({ length: 7 }, (_, i) => (
            <group key={i} position={[-i * 3.15, 0, 0]}>
              <mesh>
                <boxGeometry args={[2.9, 1.02, 0.95]} />
                <meshStandardMaterial color="#dde6f5" roughness={0.35} metalness={0.45} />
              </mesh>
              {/* Coral accent stripe */}
              <mesh position={[0, -0.25, 0.49]}>
                <boxGeometry args={[2.86, 0.14, 0.03]} />
                <meshBasicMaterial color="#ff7a59" toneMapped={false} />
              </mesh>
              {/* Warm glowing passenger windows */}
              {[-0.95, -0.32, 0.32, 0.95].map((wx) => (
                <mesh key={wx} position={[wx, 0.12, 0.49]}>
                  <boxGeometry args={[0.48, 0.32, 0.03]} />
                  <meshBasicMaterial color="#ffe4a3" toneMapped={false} />
                </mesh>
              ))}
            </group>
          ))}
          {/* Train lead headlight */}
          <mesh position={[1.5, -0.05, 0]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshBasicMaterial color="#fff3d6" toneMapped={false} />
          </mesh>
          <pointLight position={[2.2, 0.2, 1.2]} color="#ffd180" intensity={12} distance={14} decay={2} />
        </group>
      </group>

      {/* Flying traffic light streaks */}
      <instancedMesh ref={trafficRef} args={[null, null, TRAFFIC_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

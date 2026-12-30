import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skylineWindowVertexShader, skylineWindowFragmentShader } from './shaders/skylineWindowShader.js'
import { createBrutalistFacadeMaps, createBillboardAtlasTexture, disposeMapSet } from './textures.js'

const TOWER_COUNT = 78
const TRAFFIC_COUNT = 54

const billboardVert = /* glsl */ `
  attribute vec2 aAtlasOffset;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv * 0.5 + aAtlasOffset;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const billboardFrag = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vec3 col = texture2D(uAtlas, vUv).rgb * 1.48;
    float scan = 0.9 + 0.1 * sin(vUv.y * 210.0 + uTime * 3.0);
    col *= scan;
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor * 0.72, 0.0, 0.85));
    gl_FragColor = vec4(col, 1.0);
  }
`

// Build a single merged BufferGeometry of thin 3D sagging catenary utility cables (1 draw call).
function buildCatenaryGeometry(spans, segments = 12, radius = 0.025) {
  const positions = []
  const indices = []
  let vertexOffset = 0
  const radialSegs = 4

  spans.forEach(([p0, p1, sag]) => {
    const start = new THREE.Vector3(...p0)
    const end = new THREE.Vector3(...p1)
    const dir = new THREE.Vector3().subVectors(end, start).normalize()
    const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
    const sideA = new THREE.Vector3().crossVectors(dir, up).normalize()
    const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize()

    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments
      const pt = new THREE.Vector3().lerpVectors(start, end, t)
      pt.y -= 4 * sag * t * (1 - t)
      for (let j = 0; j < radialSegs; j += 1) {
        const ang = (j / radialSegs) * Math.PI * 2
        const ox = Math.cos(ang) * radius
        const oy = Math.sin(ang) * radius
        positions.push(
          pt.x + sideA.x * ox + sideB.x * oy,
          pt.y + sideA.y * ox + sideB.y * oy,
          pt.z + sideA.z * ox + sideB.z * oy
        )
      }
    }

    for (let i = 0; i < segments; i += 1) {
      const rowA = vertexOffset + i * radialSegs
      const rowB = vertexOffset + (i + 1) * radialSegs
      for (let j = 0; j < radialSegs; j += 1) {
        const nj = (j + 1) % radialSegs
        indices.push(rowA + j, rowB + j, rowA + nj)
        indices.push(rowA + nj, rowB + j, rowB + nj)
      }
    }
    vertexOffset += (segments + 1) * radialSegs
  })

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export default function SkylineAndTrain({ weather, fogColor, fogDensity = 0.015, lightningRef }) {
  const towersRef = useRef()
  const hvacRef = useRef()
  const antennaRef = useRef()
  const beaconRef = useRef()
  const waterTowerRef = useRef()
  const waterCapRef = useRef()
  const billboardFrameRef = useRef()
  const billboardFaceRef = useRef()
  const trafficRef = useRef()
  const trainRef = useRef()

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmpFogColor = useMemo(() => new THREE.Color(fogColor), [])
  const headlightColor = useMemo(() => new THREE.Color('#ffe4ad').multiplyScalar(1.8), [])
  const taillightColor = useMemo(() => new THREE.Color('#ff593f').multiplyScalar(1.85), [])
  const trainWindowColor = useMemo(() => new THREE.Color('#ffdea0').multiplyScalar(1.75), [])
  const trainStripeColor = useMemo(() => new THREE.Color('#ff6e4f').multiplyScalar(1.7), [])
  const trainHeadColor = useMemo(() => new THREE.Color('#fff2d4').multiplyScalar(2.4), [])
  const railGlowColor = useMemo(() => new THREE.Color('#ffd180').multiplyScalar(1.45), [])

  const facadeMaps = useMemo(() => createBrutalistFacadeMaps(), [])
  const billboardAtlas = useMemo(() => createBillboardAtlasTexture(), [])

  useEffect(() => {
    return () => {
      disposeMapSet(facadeMaps)
      billboardAtlas.dispose()
    }
  }, [facadeMaps, billboardAtlas])

  const towerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
      uFacadeMap: { value: facadeMaps.map },
      uEmissiveMap: { value: facadeMaps.emissiveMap },
      uRoughMap: { value: facadeMaps.roughnessMap },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [facadeMaps]
  )

  const billboardUniforms = useMemo(
    () => ({
      uAtlas: { value: billboardAtlas },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
      uTime: { value: 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [billboardAtlas]
  )

  // Deterministic brutalist skyline + instanced rooftop clutter + catenary utility spans
  const { towerData, towerColors, hvacList, antennaList, waterTowerList, billboardList, billboardOffsets, cableGeo } =
    useMemo(() => {
      const data = []
      const colors = new Float32Array(TOWER_COUNT * 3)
      const hvacs = []
      const antennas = []
      const waterTowers = []
      const billboards = []
      const bOffsets = []
      const spans = []

      const palette = [
        new THREE.Color('#273142'),
        new THREE.Color('#2e3748'),
        new THREE.Color('#252e3c'),
        new THREE.Color('#303949'),
      ]

      let seed = 4219
      const rand = () => {
        seed = (seed * 16807) % 2147483647
        return (seed - 1) / 2147483646
      }

      for (let i = 0; i < TOWER_COUNT; i += 1) {
        const spread = (i / TOWER_COUNT) * Math.PI * 1.15 - Math.PI * 0.575
        const radius = 26 + rand() * 34 + (i % 3) * 7
        const x = Math.sin(spread) * radius * 1.24
        const z = -Math.cos(spread) * radius - 9
        const w = 3.0 + rand() * 4.8
        const d = 3.0 + rand() * 4.8
        const valley = Math.min(1, Math.abs(spread) / 0.42)
        const h = 8 + rand() * 14 + valley * (8 + rand() * 18)
        const topY = h / 2 - 12 + h / 2
        const tw = { x, z, w, h, d, y: h / 2 - 12, topY }
        data.push(tw)
        palette[Math.floor(rand() * palette.length)].toArray(colors, i * 3)

        // Scatter 1–2 rooftop HVAC units per tower
        const hCount = rand() > 0.35 ? 2 : 1
        for (let k = 0; k < hCount; k += 1) {
          hvacs.push({
            x: x + (rand() - 0.5) * w * 0.58,
            y: topY + 0.36,
            z: z + (rand() - 0.5) * d * 0.58,
            sx: 0.65 + rand() * 0.85,
            sy: 0.5 + rand() * 0.55,
            sz: 0.55 + rand() * 0.7,
            ry: rand() * Math.PI,
          })
        }

        // Tall broadcast antennas + HDR aviation beacons
        if (rand() > 0.38) {
          const ah = 2.6 + rand() * 4.8
          const ax = x + (rand() - 0.5) * w * 0.55
          const az = z + (rand() - 0.5) * d * 0.55
          antennas.push({ x: ax, y: topY + ah / 2, z: az, h: ah, top: topY + ah })
        }

        // Elevated water towers on selected brutalist roofs
        if (rand() > 0.66) {
          waterTowers.push({
            x: x + (rand() - 0.5) * w * 0.42,
            y: topY + 1.15,
            z: z + (rand() - 0.5) * d * 0.42,
            r: 0.62 + rand() * 0.38,
          })
        }

        // Glowing holographic billboards facing the rooftop deck
        if (rand() > 0.56 && radius < 58) {
          const bw = 2.4 + rand() * 1.9
          const bh = bw * 0.58
          const yaw = Math.atan2(-x, -z) + (rand() - 0.5) * 0.35
          const tile = Math.floor(rand() * 4)
          billboards.push({
            x: x + Math.sin(yaw) * (d * 0.25),
            y: topY + bh * 0.55 + 0.35,
            z: z + Math.cos(yaw) * (d * 0.25),
            bw,
            bh,
            yaw,
          })
          bOffsets.push((tile % 2) * 0.5, Math.floor(tile / 2) * 0.5)
        }
      }

      // Connect nearby skyline towers with sagging catenary utility cables
      for (let i = 0; i < data.length; i += 1) {
        const a = data[i]
        for (let j = i + 1; j < data.length; j += 1) {
          const b = data[j]
          const dist = Math.hypot(a.x - b.x, a.z - b.z)
          if (dist > 6 && dist < 13.5 && Math.abs(a.topY - b.topY) < 7 && spans.length < 34) {
            const ya = a.topY - 0.35 - rand() * 1.6
            const yb = b.topY - 0.35 - rand() * 1.6
            spans.push([
              [a.x, ya, a.z],
              [b.x, yb, b.z],
              0.7 + dist * 0.08,
            ])
          }
        }
      }

      return {
        towerData: data,
        towerColors: colors,
        hvacList: hvacs,
        antennaList: antennas,
        waterTowerList: waterTowers,
        billboardList: billboards,
        billboardOffsets: new Float32Array(bOffsets),
        cableGeo: buildCatenaryGeometry(spans, 12, 0.032),
      }
    }, [])

  useEffect(() => () => cableGeo.dispose(), [cableGeo])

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
    if (towersRef.current) {
      towerData.forEach((tw, i) => {
        dummy.position.set(tw.x, tw.y, tw.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(tw.w, tw.h, tw.d)
        dummy.updateMatrix()
        towersRef.current.setMatrixAt(i, dummy.matrix)
      })
      towersRef.current.instanceMatrix.needsUpdate = true
      towersRef.current.geometry.setAttribute('aTowerColor', new THREE.InstancedBufferAttribute(towerColors, 3))
    }

    if (hvacRef.current) {
      hvacList.forEach((u, i) => {
        dummy.position.set(u.x, u.y, u.z)
        dummy.rotation.set(0, u.ry, 0)
        dummy.scale.set(u.sx, u.sy, u.sz)
        dummy.updateMatrix()
        hvacRef.current.setMatrixAt(i, dummy.matrix)
      })
      hvacRef.current.instanceMatrix.needsUpdate = true
    }

    if (antennaRef.current && beaconRef.current) {
      const redBeacon = new THREE.Color('#ff4e36').multiplyScalar(2.4)
      const amberBeacon = new THREE.Color('#ffba66').multiplyScalar(2.0)
      antennaList.forEach((a, i) => {
        dummy.position.set(a.x, a.y, a.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, a.h, 1)
        dummy.updateMatrix()
        antennaRef.current.setMatrixAt(i, dummy.matrix)

        dummy.position.set(a.x, a.top, a.z)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        beaconRef.current.setMatrixAt(i, dummy.matrix)
        beaconRef.current.setColorAt(i, i % 2 === 0 ? redBeacon : amberBeacon)
      })
      antennaRef.current.instanceMatrix.needsUpdate = true
      beaconRef.current.instanceMatrix.needsUpdate = true
      if (beaconRef.current.instanceColor) beaconRef.current.instanceColor.needsUpdate = true
    }

    if (waterTowerRef.current && waterCapRef.current) {
      waterTowerList.forEach((wt, i) => {
        dummy.position.set(wt.x, wt.y, wt.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(wt.r, 1.35, wt.r)
        dummy.updateMatrix()
        waterTowerRef.current.setMatrixAt(i, dummy.matrix)

        dummy.position.set(wt.x, wt.y + 0.9, wt.z)
        dummy.scale.set(wt.r * 1.08, 0.55, wt.r * 1.08)
        dummy.updateMatrix()
        waterCapRef.current.setMatrixAt(i, dummy.matrix)
      })
      waterTowerRef.current.instanceMatrix.needsUpdate = true
      waterCapRef.current.instanceMatrix.needsUpdate = true
    }

    if (billboardFrameRef.current && billboardFaceRef.current) {
      billboardList.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z)
        dummy.rotation.set(0, b.yaw, 0)
        dummy.scale.set(b.bw + 0.14, b.bh + 0.14, 0.12)
        dummy.updateMatrix()
        billboardFrameRef.current.setMatrixAt(i, dummy.matrix)

        dummy.position.set(b.x + Math.sin(b.yaw) * 0.08, b.y, b.z + Math.cos(b.yaw) * 0.08)
        dummy.scale.set(b.bw, b.bh, 1)
        dummy.updateMatrix()
        billboardFaceRef.current.setMatrixAt(i, dummy.matrix)
      })
      billboardFrameRef.current.instanceMatrix.needsUpdate = true
      billboardFaceRef.current.instanceMatrix.needsUpdate = true
      billboardFaceRef.current.geometry.setAttribute(
        'aAtlasOffset',
        new THREE.InstancedBufferAttribute(billboardOffsets, 2)
      )
    }
  }, [towerData, towerColors, hvacList, antennaList, waterTowerList, billboardList, billboardOffsets, dummy])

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
    towerUniforms.uFogColor.value.lerp(tmpFogColor, 0.06)
    towerUniforms.uFogDensity.value = THREE.MathUtils.lerp(towerUniforms.uFogDensity.value, fogDensity, 0.06)

    billboardUniforms.uTime.value = t
    billboardUniforms.uFogColor.value.copy(towerUniforms.uFogColor.value)
    billboardUniforms.uFogDensity.value = towerUniforms.uFogDensity.value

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
      {/* Curved instanced brutalist skyline sampling weathered concrete + ~40% dark window atlas */}
      <instancedMesh ref={towersRef} args={[null, null, TOWER_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <shaderMaterial
          vertexShader={skylineWindowVertexShader}
          fragmentShader={skylineWindowFragmentShader}
          uniforms={towerUniforms}
        />
      </instancedMesh>

      {/* Instanced skyline rooftop HVAC units */}
      <instancedMesh ref={hvacRef} args={[null, null, hvacList.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#2a3545" roughness={0.68} metalness={0.55} />
      </instancedMesh>

      {/* Instanced rooftop broadcast antennas + HDR blinking-tip aviation beacons */}
      <instancedMesh ref={antennaRef} args={[null, null, antennaList.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.04, 0.1, 1, 5]} />
        <meshStandardMaterial color="#3c4c63" metalness={0.78} roughness={0.42} />
      </instancedMesh>
      <instancedMesh ref={beaconRef} args={[null, null, antennaList.length]} frustumCulled={false}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Instanced rooftop water towers */}
      <instancedMesh ref={waterTowerRef} args={[null, null, waterTowerList.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 12]} />
        <meshStandardMaterial color="#2e3b4e" roughness={0.76} metalness={0.42} />
      </instancedMesh>
      <instancedMesh ref={waterCapRef} args={[null, null, waterTowerList.length]} frustumCulled={false}>
        <coneGeometry args={[1, 1, 12]} />
        <meshStandardMaterial color="#1a2230" roughness={0.82} metalness={0.35} />
      </instancedMesh>

      {/* Instanced glowing holographic billboards */}
      <instancedMesh ref={billboardFrameRef} args={[null, null, billboardList.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#161f2c" metalness={0.72} roughness={0.46} />
      </instancedMesh>
      <instancedMesh ref={billboardFaceRef} args={[null, null, billboardList.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial
          vertexShader={billboardVert}
          fragmentShader={billboardFrag}
          uniforms={billboardUniforms}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Merged sagging catenary utility cables strung across the skyline */}
      <mesh geometry={cableGeo}>
        <meshBasicMaterial color="#0b111b" />
      </mesh>

      {/* Elevated rail viaduct spanning the dusk horizon */}
      <group position={[0, 1.4, -27]}>
        <mesh>
          <boxGeometry args={[106, 0.65, 1.8]} />
          <meshStandardMaterial color="#192230" roughness={0.82} metalness={0.42} />
        </mesh>
        <mesh position={[0, 0.34, 0.91]}>
          <boxGeometry args={[106, 0.06, 0.06]} />
          <meshBasicMaterial color={railGlowColor} toneMapped={false} />
        </mesh>
        {[-38, -22, -6, 10, 26, 42].map((px) => (
          <mesh key={px} position={[px, -8.5, 0]}>
            <boxGeometry args={[1.15, 17, 1.3]} />
            <meshStandardMaterial color="#151d29" roughness={0.88} metalness={0.28} />
          </mesh>
        ))}

        {/* Animated sky-train (7 cars) */}
        <group ref={trainRef} position={[-20, 0.85, 0]}>
          {Array.from({ length: 7 }, (_, i) => (
            <group key={i} position={[-i * 3.15, 0, 0]}>
              <mesh>
                <boxGeometry args={[2.9, 1.02, 0.95]} />
                <meshStandardMaterial color="#c9d4e6" roughness={0.34} metalness={0.5} />
              </mesh>
              <mesh position={[0, -0.25, 0.49]}>
                <boxGeometry args={[2.86, 0.14, 0.03]} />
                <meshBasicMaterial color={trainStripeColor} toneMapped={false} />
              </mesh>
              {[-0.95, -0.32, 0.32, 0.95].map((wx) => (
                <mesh key={wx} position={[wx, 0.12, 0.49]}>
                  <boxGeometry args={[0.48, 0.32, 0.03]} />
                  <meshBasicMaterial color={trainWindowColor} toneMapped={false} />
                </mesh>
              ))}
            </group>
          ))}
          <mesh position={[1.5, -0.05, 0]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshBasicMaterial color={trainHeadColor} toneMapped={false} />
          </mesh>
          <pointLight position={[2.2, 0.2, 1.2]} color="#ffd180" intensity={18} distance={16} decay={2} />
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

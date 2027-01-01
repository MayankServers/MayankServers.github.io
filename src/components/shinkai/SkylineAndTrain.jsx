import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skylineWindowVertexShader, skylineWindowFragmentShader } from './shaders/skylineWindowShader.js'
import {
  createSkylineArchetypes,
  disposeSkylineArchetypes,
  createCommTowerGeometry,
} from './skylineGeometry.js'
import { createBillboardAtlasTexture, createHelipadTexture } from './textures.js'
import MetroTrain from './MetroTrain.jsx'

const FG_COUNT = 18     // High-detail foreground megastructures & corporate glass towers
const MID_COUNT = 76    // Detailed midground skyscrapers across 6 silhouettes
const BG_COUNT = 68     // Lightweight LOD background monoliths/spires receding into haze
const TRAFFIC_COUNT = 58
const FLYER_COUNT = 12
const BASE_Y = -12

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
    float seed = floor(vWorldPos.x * 0.25) * 3.17;
    // Rare subtle holographic scan micro-shift
    float slot = floor(uTime * 5.0 + seed);
    float tear = step(0.955, fract(sin(slot * 91.7) * 43758.5))
               * smoothstep(0.06, 0.0, abs(fract(vUv.y * 2.0) - fract(slot * 0.37)));
    vec2 uv = vUv + vec2(tear * 0.014, 0.0);

    float pulse = 0.88 + 0.12 * sin(uTime * 1.45 + seed);
    float band = smoothstep(0.09, 0.0, abs(fract(uv.y * 2.0 - uTime * 0.16 + seed * 0.1) - 0.5));
    vec3 texCol = texture2D(uAtlas, uv).rgb;
    vec3 col = texCol * (1.06 + band * 0.26) * pulse;
    float scan = 0.90 + 0.10 * sin(vUv.y * 240.0 + uTime * 3.4);
    col *= scan;

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    col = mix(col, mix(uFogColor, vec3(0.055, 0.062, 0.145), 0.35), clamp(fogFactor * 0.74, 0.0, 0.88));
    gl_FragColor = vec4(col, 1.0);
  }
`

function buildCatenaryGeometry(spans, segments = 12, radius = 0.026) {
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

function towerLocalToWorld(tw, lx, ly, lz) {
  const sx = lx * tw.w
  const sy = ly * tw.h
  const sz = lz * tw.d
  const cos = Math.cos(tw.yaw)
  const sin = Math.sin(tw.yaw)
  return {
    x: tw.x + sx * cos + sz * sin,
    y: BASE_Y + sy,
    z: tw.z - sx * sin + sz * cos,
  }
}

function ArchetypeInstancedMesh({ geometry, instances, uniforms }) {
  const ref = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const { seeds, colorTemps, tierHeights } = useMemo(() => {
    const n = instances.length
    const sArr = new Float32Array(n)
    const tArr = new Float32Array(n)
    const hArr = new Float32Array(n * 3)
    instances.forEach((tw, i) => {
      sArr[i] = tw.seed
      tArr[i] = tw.colorTemp
      hArr[i * 3 + 0] = tw.w
      hArr[i * 3 + 1] = tw.h
      hArr[i * 3 + 2] = tw.d
    })
    return { seeds: sArr, colorTemps: tArr, tierHeights: hArr }
  }, [instances])

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || instances.length === 0) return
    instances.forEach((tw, i) => {
      dummy.position.set(tw.x, BASE_Y, tw.z)
      dummy.rotation.set(0, tw.yaw, 0)
      dummy.scale.set(tw.w, tw.h, tw.d)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
    mesh.geometry.setAttribute('aColorTemp', new THREE.InstancedBufferAttribute(colorTemps, 1))
    mesh.geometry.setAttribute('aTierHeight', new THREE.InstancedBufferAttribute(tierHeights, 3))
  }, [instances, seeds, colorTemps, tierHeights, dummy])

  if (instances.length === 0) return null

  return (
    <instancedMesh ref={ref} args={[geometry, null, instances.length]} frustumCulled={false}>
      <shaderMaterial
        vertexShader={skylineWindowVertexShader}
        fragmentShader={skylineWindowFragmentShader}
        uniforms={uniforms}
      />
    </instancedMesh>
  )
}

function NeoDelhiLandmark() {
  const beaconRef = useRef()
  const ringHdr = useMemo(() => new THREE.Color('#ff8e47').multiplyScalar(1.32), [])
  const cyanRingHdr = useMemo(() => new THREE.Color('#38d9ff').multiplyScalar(1.2), [])
  const beaconHdr = useMemo(() => new THREE.Color('#ff2b20').multiplyScalar(2.05), [])

  useFrame((state) => {
    if (beaconRef.current) {
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 0.95), 7)
      beaconRef.current.scale.setScalar(0.85 + pulse * 0.7)
    }
  })

  return (
    <group position={[-11.5, -14, -68]}>
      <mesh position={[0, 6, 0]}>
        <cylinderGeometry args={[4.6, 7.2, 12, 8]} />
        <meshStandardMaterial color="#191b2e" roughness={0.62} metalness={0.58} />
      </mesh>
      <mesh position={[0, 22, 0]}>
        <cylinderGeometry args={[2.1, 4.4, 24, 8]} />
        <meshStandardMaterial color="#162038" roughness={0.22} metalness={0.86} />
      </mesh>
      <mesh position={[0, 32, 0]}>
        <cylinderGeometry args={[4.1, 2.2, 3.6, 12]} />
        <meshStandardMaterial color="#232842" roughness={0.34} metalness={0.82} />
      </mesh>
      <mesh position={[0, 34.4, 0]}>
        <cylinderGeometry args={[2.4, 4.1, 2.2, 12]} />
        <meshStandardMaterial color="#1b2238" roughness={0.28} metalness={0.85} />
      </mesh>
      <mesh position={[0, 33.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.15, 0.14, 8, 24]} />
        <meshBasicMaterial color={ringHdr} toneMapped={false} />
      </mesh>
      <mesh position={[0, 25.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.25, 0.1, 8, 24]} />
        <meshBasicMaterial color={cyanRingHdr} toneMapped={false} />
      </mesh>
      <mesh position={[0, 44, 0]}>
        <cylinderGeometry args={[0.08, 0.65, 18, 8]} />
        <meshStandardMaterial color="#3c4666" roughness={0.38} metalness={0.84} />
      </mesh>
      <mesh ref={beaconRef} position={[0, 53.2, 0]}>
        <sphereGeometry args={[0.38, 10, 10]} />
        <meshBasicMaterial color={beaconHdr} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function SkylineAndTrain({ weather, fogColor, fogDensity = 0.0168, lightningRef }) {
  const hvacRef = useRef()
  const antennaRef = useRef()
  const commTowerRef = useRef()
  const beaconRef = useRef()
  const waterTowerRef = useRef()
  const waterCapRef = useRef()
  const dishRef = useRef()
  const helipadRef = useRef()
  const helipadRimRef = useRef()
  const billboardFrameRef = useRef()
  const billboardFaceRef = useRef()
  const trafficRef = useRef()
  const flyersRef = useRef()

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmpFogColor = useMemo(() => new THREE.Color(fogColor), [])
  const tmpBeaconColor = useMemo(() => new THREE.Color(), [])
  const redBeaconBase = useMemo(() => new THREE.Color('#ff261c').multiplyScalar(1.95), [])
  const redBeaconDim = useMemo(() => new THREE.Color('#2d0706'), [])
  const amberBeaconBase = useMemo(() => new THREE.Color('#ff9d4a').multiplyScalar(1.22), [])
  const headlightColor = useMemo(() => new THREE.Color('#ffdca0').multiplyScalar(1.42), [])
  const taillightColor = useMemo(() => new THREE.Color('#ff4936').multiplyScalar(1.52), [])
  const flyerCyanHdr = useMemo(() => new THREE.Color('#5ce1ff').multiplyScalar(1.28), [])
  const flyerRedHdr = useMemo(() => new THREE.Color('#ff4a38').multiplyScalar(1.48), [])

  const hazeTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0.0, 'rgba(255,255,255,0)')
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)')
    g.addColorStop(0.75, 'rgba(255,255,255,0.85)')
    g.addColorStop(1.0, 'rgba(255,255,255,0.22)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 4, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  const archetypes = useMemo(() => createSkylineArchetypes(), [])
  const commTowerGeo = useMemo(() => createCommTowerGeometry(), [])
  const billboardAtlas = useMemo(() => createBillboardAtlasTexture(), [])
  const helipadTex = useMemo(() => createHelipadTexture(), [])

  useEffect(() => {
    return () => {
      disposeSkylineArchetypes(archetypes)
      commTowerGeo.dispose()
      billboardAtlas.dispose()
      helipadTex.dispose()
      hazeTex.dispose()
    }
  }, [archetypes, commTowerGeo, billboardAtlas, helipadTex, hazeTex])

  const towerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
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

  // Deterministic 3-Layer Megacity Generation (FG: 18 hero | MID: 76 detailed | BG: 68 LOD)
  const {
    fgGroups,
    midGroups,
    bgGroups,
    hvacList,
    antennaList,
    commList,
    waterTowerList,
    dishList,
    helipadList,
    billboardList,
    billboardOffsets,
    cableGeo,
  } = useMemo(() => {
    const fGroups = archetypes.fg.map(() => [])
    const mGroups = archetypes.mid.map(() => [])
    const bGroups = archetypes.bg.map(() => [])
    const linkableTowers = []
    const hvacs = []
    const antennas = []
    const comms = []
    const waterTowers = []
    const dishes = []
    const helipads = []
    const billboards = []
    const bOffsets = []
    const spans = []

    let seed = 4219
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }

    const populateProps = (tw, arch, isForeground) => {
      arch.roofSpots.forEach(([lx, ly, lz, maxScale], spotIdx) => {
        const p = towerLocalToWorld(tw, lx, ly, lz)
        const sBase = Math.min(tw.w, tw.d) * maxScale
        const roll = rand()
        if (roll < 0.48) {
          hvacs.push({
            x: p.x,
            y: p.y + 0.34,
            z: p.z,
            sx: 0.58 + sBase * 0.92,
            sy: 0.48 + rand() * 0.48,
            sz: 0.52 + sBase * 0.84,
            ry: tw.yaw + (spotIdx % 2) * 1.1,
          })
        } else if (roll < 0.76) {
          dishes.push({
            x: p.x,
            y: p.y + 0.48,
            z: p.z,
            s: 0.65 + rand() * 0.45,
            ry: Math.atan2(-tw.x, -tw.z) + (rand() - 0.5) * 0.6,
          })
        } else if (tw.h < 32) {
          waterTowers.push({
            x: p.x,
            y: p.y + 0.82,
            z: p.z,
            r: 0.48 + rand() * 0.34,
          })
        }
      })

      arch.commSpots?.forEach(([lx, ly, lz]) => {
        if (isForeground || rand() > 0.52) {
          const p = towerLocalToWorld(tw, lx, ly, lz)
          const ch = 2.6 + rand() * 3.4
          comms.push({ x: p.x, y: p.y, z: p.z, h: ch, s: 1.0 + rand() * 0.6, ry: tw.yaw + rand() * 0.5 })
        }
      })

      arch.spireSpots.forEach(([lx, ly, lz]) => {
        if (tw.h > 20 || isForeground || rand() > 0.48) {
          const p = towerLocalToWorld(tw, lx, ly, lz)
          const ah = 2.8 + (tw.h > 29 ? 3.4 : 1.0) + rand() * 4.0
          antennas.push({
            x: p.x,
            y: p.y + ah * 0.5,
            z: p.z,
            h: ah,
            top: p.y + ah,
            isTall: p.y + ah > 13.0,
          })
        }
      })

      if (arch.helipadSpots.length > 0 && rand() > 0.56 && tw.w > 4.2) {
        const [lx, ly, lz, rad] = arch.helipadSpots[0]
        const p = towerLocalToWorld(tw, lx, ly, lz)
        helipads.push({ x: p.x, y: p.y + 0.04, z: p.z, r: Math.min(tw.w, tw.d) * rad, ry: tw.yaw })
      }
    }

    // --- LAYER 1: FOREGROUND HIGH-DETAIL ARCHITECTURE (flanking rooftop, keeping center sunset open) ---
    for (let i = 0; i < FG_COUNT; i += 1) {
      const side = i % 2 === 0 ? -1 : 1
      const spread = (0.19 + (Math.floor(i / 2) / (FG_COUNT / 2)) * 0.48) * Math.PI * 0.92 * side
      const radius = 21 + rand() * 10
      const x = Math.sin(spread) * radius * 1.18
      const z = -Math.cos(spread) * radius - 10.5
      // Skip anything dead-center behind hero title/sunset spire gap
      if (Math.abs(x) < 10.5 && z > -29) continue

      const archIdx = i % archetypes.fg.length
      const w = 4.2 + rand() * 3.8
      const d = 3.8 + rand() * 3.4
      let tz = z
      const halfSpan = Math.max(w, d) * 0.65
      if (Math.abs(x) < 72 && tz > -30.8 - halfSpan && tz < -23.2 + halfSpan) {
        tz = -31.2 - halfSpan
      }
      const h = 15 + rand() * 16 + (Math.abs(spread) > 0.6 ? 6 : 0)
      const tw = { x, z: tz, w, h, d, yaw: (rand() - 0.5) * 0.42, seed: rand(), colorTemp: rand(), topY: BASE_Y + h }
      fGroups[archIdx].push(tw)
      linkableTowers.push(tw)
      populateProps(tw, archetypes.fg[archIdx], true)
    }

    // --- LAYER 2: MIDGROUND DETAILED SKYSCRAPERS WITH ADVERTISEMENTS & ILLUMINATED WINDOWS ---
    for (let i = 0; i < MID_COUNT; i += 1) {
      const spread = (i / MID_COUNT) * Math.PI * 1.24 - Math.PI * 0.62
      const ring = i % 3
      const radius = 31 + rand() * 25 + ring * 7.5
      const x = Math.sin(spread) * radius * 1.26
      const z = -Math.cos(spread) * radius - 11.5
      const valley = Math.min(1, Math.abs(spread) / 0.40)

      const archIdx = Math.floor(rand() * archetypes.mid.length)
      const w = archIdx === 3 ? 6.2 + rand() * 3.0 : 3.8 + rand() * 4.6
      const d = 3.4 + rand() * 4.2
      let tz = z
      const halfSpan = Math.max(w, d) * 0.68
      if (Math.abs(x) < 72 && tz > -31.2 - halfSpan && tz < -22.8 + halfSpan) {
        tz = -31.8 - halfSpan
      }
      const h = 12 + rand() * 15 + valley * (10 + rand() * 22) + (ring === 2 ? 5.5 : 0)
      const yaw = (rand() - 0.5) * 0.48 + (archIdx === 3 ? Math.atan2(-x, -tz) * 0.35 : 0)
      const tw = { x, z: tz, w, h, d, yaw, seed: rand(), colorTemp: rand(), topY: BASE_Y + h }
      mGroups[archIdx].push(tw)
      linkableTowers.push(tw)
      populateProps(tw, archetypes.mid[archIdx], false)

      // Distant glowing animated advertisements anchored cleanly onto midground towers
      if (rand() > 0.62 && radius < 56 && h < 32) {
        const bw = 2.4 + rand() * 1.8
        const bh = bw * 0.56
        const byaw = Math.atan2(-x, -tz) + (rand() - 0.5) * 0.26
        const tile = billboards.length % 4
        billboards.push({
          x: x + Math.sin(byaw) * (d * 0.38),
          y: tw.topY + bh * 0.52 + 0.1,
          z: tz + Math.cos(byaw) * (d * 0.38),
          bw,
          bh,
          yaw: byaw,
        })
        bOffsets.push((tile % 2) * 0.5, Math.floor(tile / 2) * 0.5)
      }
    }

    // --- LAYER 3: BACKGROUND LOW-POLY LOD MEGACITY SILHOUETTES ---
    for (let i = 0; i < BG_COUNT; i += 1) {
      const spread = (i / BG_COUNT) * Math.PI * 1.32 - Math.PI * 0.66
      const radius = 58 + rand() * 34 + (i % 2) * 10
      const x = Math.sin(spread) * radius * 1.35
      const z = -Math.cos(spread) * radius - 14
      const valley = Math.min(1, Math.abs(spread) / 0.38)

      const archIdx = i % archetypes.bg.length
      const w = 5.4 + rand() * 6.5
      const d = 5.0 + rand() * 5.8
      const h = 18 + rand() * 18 + valley * (14 + rand() * 24)
      const tw = { x, z, w, h, d, yaw: (rand() - 0.5) * 0.4, seed: rand(), colorTemp: rand(), topY: BASE_Y + h }
      bGroups[archIdx].push(tw)

      // Occasional distant peak red beacon for depth scale
      if (rand() > 0.68) {
        const ah = 4 + rand() * 6
        antennas.push({ x, y: tw.topY + ah * 0.5, z, h: ah, top: tw.topY + ah, isTall: true })
      }
    }

    // Sagging catenary utility cables linking foreground & midground towers
    for (let i = 0; i < linkableTowers.length; i += 1) {
      const a = linkableTowers[i]
      for (let j = i + 1; j < linkableTowers.length; j += 1) {
        const b = linkableTowers[j]
        const dist = Math.hypot(a.x - b.x, a.z - b.z)
        if (dist > 7 && dist < 13.5 && Math.abs(a.topY - b.topY) < 7 && spans.length < 42) {
          spans.push([
            [a.x, a.topY - 1.2 - rand() * 2.2, a.z],
            [b.x, b.topY - 1.2 - rand() * 2.2, b.z],
            0.7 + dist * 0.08,
          ])
        }
      }
    }

    return {
      fgGroups: fGroups,
      midGroups: mGroups,
      bgGroups: bGroups,
      hvacList: hvacs,
      antennaList: antennas,
      commList: comms,
      waterTowerList: waterTowers,
      dishList: dishes,
      helipadList: helipads,
      billboardList: billboards,
      billboardOffsets: new Float32Array(bOffsets),
      cableGeo: buildCatenaryGeometry(spans, 12, 0.03),
    }
  }, [archetypes])

  useEffect(() => () => cableGeo.dispose(), [cableGeo])

  const trafficData = useMemo(() => {
    let seed = 9001
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    const tiers = [-1.4, -0.3, 0.9, 2.2, 4.4]
    return Array.from({ length: TRAFFIC_COUNT }, (_, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1
      const y = tiers[idx % tiers.length] + (rand() - 0.5) * 0.45
      return {
        x: (rand() - 0.5) * 118,
        y,
        z: -24 - (idx % 4) * 3.8 - rand() * 2.5,
        speed: (1.35 + rand() * 2.1) * dir,
        len: 1.4 + rand() * 2.4,
        dir,
      }
    })
  }, [])

  const flyerData = useMemo(
    () =>
      Array.from({ length: FLYER_COUNT }, (_, i) => {
        const dir = i % 2 === 0 ? 1 : -1
        return {
          x: -58 + (i / FLYER_COUNT) * 116,
          baseY: 7.5 + (i % 4) * 3.0,
          z: -26 - (i % 3) * 11,
          speed: (3.2 + (i % 3) * 1.1) * dir,
          phase: i * 1.7,
          dir,
        }
      }),
    []
  )

  useEffect(() => {
    if (hvacRef.current && hvacList.length > 0) {
      hvacList.forEach((u, i) => {
        dummy.position.set(u.x, u.y, u.z)
        dummy.rotation.set(0, u.ry, 0)
        dummy.scale.set(u.sx, u.sy, u.sz)
        dummy.updateMatrix()
        hvacRef.current.setMatrixAt(i, dummy.matrix)
      })
      hvacRef.current.instanceMatrix.needsUpdate = true
    }

    if (commTowerRef.current && commList.length > 0) {
      commList.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z)
        dummy.rotation.set(0, c.ry, 0)
        dummy.scale.set(c.s, c.h, c.s)
        dummy.updateMatrix()
        commTowerRef.current.setMatrixAt(i, dummy.matrix)
      })
      commTowerRef.current.instanceMatrix.needsUpdate = true
    }

    if (antennaRef.current && beaconRef.current && antennaList.length > 0) {
      antennaList.forEach((a, i) => {
        dummy.position.set(a.x, a.y, a.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, a.h, 1)
        dummy.updateMatrix()
        antennaRef.current.setMatrixAt(i, dummy.matrix)

        dummy.position.set(a.x, a.top, a.z)
        dummy.scale.setScalar(a.isTall ? 1.4 : 0.95)
        dummy.updateMatrix()
        beaconRef.current.setMatrixAt(i, dummy.matrix)
        beaconRef.current.setColorAt(i, a.isTall ? redBeaconBase : amberBeaconBase)
      })
      antennaRef.current.instanceMatrix.needsUpdate = true
      beaconRef.current.instanceMatrix.needsUpdate = true
      if (beaconRef.current.instanceColor) beaconRef.current.instanceColor.needsUpdate = true
    }

    if (waterTowerRef.current && waterCapRef.current && waterTowerList.length > 0) {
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

    if (dishRef.current && dishList.length > 0) {
      dishList.forEach((d, i) => {
        dummy.position.set(d.x, d.y, d.z)
        dummy.rotation.set(0.52, d.ry, 0)
        dummy.scale.setScalar(d.s)
        dummy.updateMatrix()
        dishRef.current.setMatrixAt(i, dummy.matrix)
      })
      dishRef.current.instanceMatrix.needsUpdate = true
    }

    if (helipadRef.current && helipadRimRef.current && helipadList.length > 0) {
      helipadList.forEach((hp, i) => {
        dummy.position.set(hp.x, hp.y, hp.z)
        dummy.rotation.set(0, hp.ry, 0)
        dummy.scale.set(hp.r, 0.14, hp.r)
        dummy.updateMatrix()
        helipadRef.current.setMatrixAt(i, dummy.matrix)

        dummy.position.set(hp.x, hp.y + 0.08, hp.z)
        dummy.rotation.set(Math.PI / 2, 0, hp.ry)
        dummy.scale.set(hp.r * 0.94, hp.r * 0.94, 1)
        dummy.updateMatrix()
        helipadRimRef.current.setMatrixAt(i, dummy.matrix)
      })
      helipadRef.current.instanceMatrix.needsUpdate = true
      helipadRimRef.current.instanceMatrix.needsUpdate = true
    }

    if (billboardFrameRef.current && billboardFaceRef.current && billboardList.length > 0) {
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
  }, [
    hvacList,
    commList,
    antennaList,
    waterTowerList,
    dishList,
    helipadList,
    billboardList,
    billboardOffsets,
    dummy,
    redBeaconBase,
    amberBeaconBase,
  ])

  useEffect(() => {
    if (!trafficRef.current) return
    for (let i = 0; i < TRAFFIC_COUNT; i += 1) {
      trafficRef.current.setColorAt(i, trafficData[i].dir > 0 ? headlightColor : taillightColor)
    }
    if (trafficRef.current.instanceColor) trafficRef.current.instanceColor.needsUpdate = true
  }, [trafficData, headlightColor, taillightColor])

  useEffect(() => {
    if (!flyersRef.current) return
    for (let i = 0; i < FLYER_COUNT; i += 1) {
      flyersRef.current.setColorAt(i, flyerData[i].dir > 0 ? flyerCyanHdr : flyerRedHdr)
    }
    if (flyersRef.current.instanceColor) flyersRef.current.instanceColor.needsUpdate = true
  }, [flyerData, flyerCyanHdr, flyerRedHdr])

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

    if (beaconRef.current && antennaList.length > 0) {
      for (let i = 0; i < antennaList.length; i += 1) {
        const a = antennaList[i]
        if (a.isTall) {
          const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 1.05 + i * 1.43), 7)
          tmpBeaconColor.copy(redBeaconDim).lerp(redBeaconBase, pulse)
          beaconRef.current.setColorAt(i, tmpBeaconColor)
        } else {
          const gentle = 0.5 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.78 + i * 2.1), 4)
          tmpBeaconColor.copy(amberBeaconBase).multiplyScalar(gentle)
          beaconRef.current.setColorAt(i, tmpBeaconColor)
        }
      }
      if (beaconRef.current.instanceColor) beaconRef.current.instanceColor.needsUpdate = true
    }

    if (trafficRef.current) {
      for (let i = 0; i < TRAFFIC_COUNT; i += 1) {
        const car = trafficData[i]
        car.x += car.speed * dt
        if (car.x > 62) car.x = -62
        if (car.x < -62) car.x = 62
        dummy.position.set(car.x, car.y, car.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(car.len, 0.06, 0.06)
        dummy.updateMatrix()
        trafficRef.current.setMatrixAt(i, dummy.matrix)
      }
      trafficRef.current.instanceMatrix.needsUpdate = true
    }

    if (flyersRef.current) {
      for (let i = 0; i < FLYER_COUNT; i += 1) {
        const f = flyerData[i]
        f.x += f.speed * dt
        if (f.x > 66) f.x = -66
        if (f.x < -66) f.x = 66
        const y = f.baseY + Math.sin(t * 0.6 + f.phase) * 0.45
        dummy.position.set(f.x, y, f.z)
        dummy.rotation.set(0, 0, Math.sin(t * 0.6 + f.phase) * 0.05 * f.dir)
        dummy.scale.set(0.95, 0.14, 0.24)
        dummy.updateMatrix()
        flyersRef.current.setMatrixAt(i, dummy.matrix)
      }
      flyersRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Distant Neo Delhi 2099 cyber-lotus spire monument */}
      <NeoDelhiLandmark />

      {/* LAYER 1: Foreground high-detail megastructures & corporate glass towers (2 draw calls) */}
      {archetypes.fg.map((arch, idx) => (
        <ArchetypeInstancedMesh
          key={`fg-${idx}`}
          geometry={arch.geometry}
          instances={fgGroups[idx]}
          uniforms={towerUniforms}
        />
      ))}

      {/* LAYER 2: Midground detailed skyscrapers across 6 silhouettes (6 draw calls) */}
      {archetypes.mid.map((arch, idx) => (
        <ArchetypeInstancedMesh
          key={`mid-${idx}`}
          geometry={arch.geometry}
          instances={midGroups[idx]}
          uniforms={towerUniforms}
        />
      ))}

      {/* LAYER 3: Background low-poly LOD monoliths & spires dissolving in atmospheric haze (2 draw calls) */}
      {archetypes.bg.map((arch, idx) => (
        <ArchetypeInstancedMesh
          key={`bg-${idx}`}
          geometry={arch.geometry}
          instances={bgGroups[idx]}
          uniforms={towerUniforms}
        />
      ))}

      {/* Instanced rooftop HVAC ventilation penthouses */}
      {hvacList.length > 0 && (
        <instancedMesh ref={hvacRef} args={[null, null, hvacList.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#212a38" roughness={0.68} metalness={0.55} />
        </instancedMesh>
      )}

      {/* Instanced 4-leg lattice rooftop communication towers */}
      {commList.length > 0 && (
        <instancedMesh ref={commTowerRef} args={[commTowerGeo, null, commList.length]} frustumCulled={false}>
          <meshStandardMaterial color="#344156" roughness={0.44} metalness={0.82} />
        </instancedMesh>
      )}

      {/* Instanced tapered spire antennas + slow-blinking red aviation beacons */}
      {antennaList.length > 0 && (
        <>
          <instancedMesh ref={antennaRef} args={[null, null, antennaList.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.025, 0.12, 1, 6]} />
            <meshStandardMaterial color="#3c4c63" metalness={0.82} roughness={0.38} />
          </instancedMesh>
          <instancedMesh ref={beaconRef} args={[null, null, antennaList.length]} frustumCulled={false}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial toneMapped={false} />
          </instancedMesh>
        </>
      )}

      {/* Instanced parabolic communication dishes */}
      {dishList.length > 0 && (
        <instancedMesh ref={dishRef} args={[null, null, dishList.length]} frustumCulled={false}>
          <sphereGeometry args={[0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
          <meshStandardMaterial color="#7e8fa8" roughness={0.44} metalness={0.6} side={THREE.DoubleSide} />
        </instancedMesh>
      )}

      {/* Instanced elevated water towers */}
      {waterTowerList.length > 0 && (
        <>
          <instancedMesh ref={waterTowerRef} args={[null, null, waterTowerList.length]} frustumCulled={false}>
            <cylinderGeometry args={[1, 1, 1, 12]} />
            <meshStandardMaterial color="#2a3648" roughness={0.78} metalness={0.38} />
          </instancedMesh>
          <instancedMesh ref={waterCapRef} args={[null, null, waterTowerList.length]} frustumCulled={false}>
            <coneGeometry args={[1, 1, 12]} />
            <meshStandardMaterial color="#18202d" roughness={0.84} metalness={0.32} />
          </instancedMesh>
        </>
      )}

      {/* Instanced rooftop helipad pads */}
      {helipadList.length > 0 && (
        <>
          <instancedMesh ref={helipadRef} args={[null, null, helipadList.length]} frustumCulled={false}>
            <cylinderGeometry args={[1, 1, 1, 18]} />
            <meshStandardMaterial map={helipadTex} roughness={0.78} metalness={0.18} />
          </instancedMesh>
          <instancedMesh ref={helipadRimRef} args={[null, null, helipadList.length]} frustumCulled={false}>
            <torusGeometry args={[1, 0.032, 6, 22]} />
            <meshBasicMaterial color={[1.15, 0.78, 0.34]} toneMapped={false} />
          </instancedMesh>
        </>
      )}

      {/* Instanced animated distant billboard ads */}
      {billboardList.length > 0 && (
        <>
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
        </>
      )}

      {/* Merged sagging catenary utility cables linking foreground & midground towers */}
      <mesh geometry={cableGeo}>
        <meshBasicMaterial color="#0b111b" />
      </mesh>

      {/* Aerodynamic Neo Delhi 2099 bullet metro & viaduct */}
      <MetroTrain position={[0, 1.4, -27]} />

      {/* Subtle depth-based Blade Runner 2049 atmospheric fog layers */}
      <mesh position={[0, 3.8, -16.5]}>
        <planeGeometry args={[96, 18]} />
        <meshBasicMaterial
          map={hazeTex}
          color={weather === 'storm' ? '#080e1d' : weather === 'drizzle' ? '#121933' : '#1b1d3a'}
          transparent
          opacity={weather === 'storm' ? 0.22 : 0.14}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh position={[0, 5.4, -32]}>
        <planeGeometry args={[132, 26]} />
        <meshBasicMaterial
          map={hazeTex}
          color={weather === 'storm' ? '#090e1c' : weather === 'drizzle' ? '#1b1b36' : '#3d2140'}
          transparent
          opacity={weather === 'storm' ? 0.26 : 0.20}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh position={[0, 7.2, -52]}>
        <planeGeometry args={[172, 36]} />
        <meshBasicMaterial
          map={hazeTex}
          color={weather === 'storm' ? '#070b18' : weather === 'drizzle' ? '#251e34' : '#73342c'}
          transparent
          opacity={weather === 'storm' ? 0.32 : 0.26}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* Distant traffic light trails & cruising aerial spinners */}
      <instancedMesh ref={trafficRef} args={[null, null, TRAFFIC_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={flyersRef} args={[null, null, FLYER_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  cyberBackdropUrl,
  createNeoDelhiSignTexture,
  createMagentaAdTowerTexture,
} from './textures.js'
import MetroTrain from './MetroTrain.jsx'

const TRAFFIC_COUNT = 54
const FLYER_COUNT = 10

// Weather-reactive shader for the photorealistic purple-orange sunset + Night City skyline matte plate.
// Keeps full crisp architectural detail during Dusk while smoothly shifting into Drizzle/Storm mood & lightning flashes.
const backdropVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const backdropFrag = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uTime;
  uniform float uStorm;
  uniform float uDrizzle;
  uniform float uLightning;
  uniform vec3 uTint;
  uniform float uTintStrength;
  varying vec2 vUv;

  void main() {
    vec3 col = texture2D(uTex, vUv).rgb;
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

    // Weather atmosphere shift (preserves Dusk identically at uStorm=0, uDrizzle=0, uTintStrength=0)
    float dim = clamp(uStorm * 0.72 + uDrizzle * 0.28, 0.0, 1.0);
    vec3 stormTint = mix(vec3(0.10, 0.12, 0.24), col * 0.42, smoothstep(0.18, 0.65, lum));
    col = mix(col, mix(col * vec3(0.76, 0.80, 1.06), stormTint, uStorm * 0.78), dim);

    // Smooth non-destructive tinting for AUTO (IST) time-of-day phases & special drink pulses
    col = mix(col, col * uTint * 1.12, clamp(uTintStrength, 0.0, 0.65));

    // Subtle living city neon twinkle on bright cyan/magenta/orange windows
    float twinkle = 0.96 + 0.04 * sin(uTime * 1.9 + vUv.x * 47.0 + vUv.y * 31.0);
    col *= mix(1.0, twinkle, smoothstep(0.45, 0.92, lum));

    // Subtle lightning illumination flashing the upper cloud deck during Storm mode / Storm Soda
    float cloudMask = smoothstep(0.42, 0.88, vUv.y);
    col += vec3(0.48, 0.56, 1.05) * uLightning * cloudMask * 0.68;

    gl_FragColor = vec4(col, 1.0);
  }
`

/**
 * Photorealistic Night City sunset & skyline backdrop plate matched 1:1 to camera frustum
 * with parallax bleed margin for cursor look-around and smooth scroll camera motion.
 */
function CyberBackdrop({ weather, lightningRef, atmosphereRef }) {
  const tex = useMemo(() => {
    const loader = new THREE.TextureLoader()
    const t = loader.load(cyberBackdropUrl)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    t.minFilter = THREE.LinearFilter
    t.magFilter = THREE.LinearFilter
    return t
  }, [])

  useEffect(() => () => tex.dispose(), [tex])

  const uniforms = useMemo(
    () => ({
      uTex: { value: tex },
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uTint: { value: new THREE.Color('#ffffff') },
      uTintStrength: { value: 0 },
    }),
    [tex]
  )
  const tmpTint = useMemo(() => new THREE.Color('#ffffff'), [])

  useFrame((state) => {
    const atmo = atmosphereRef?.current
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uStorm.value = THREE.MathUtils.lerp(uniforms.uStorm.value, atmo ? atmo.storm : weather === 'storm' ? 1.0 : 0.0, 0.035)
    uniforms.uDrizzle.value = THREE.MathUtils.lerp(uniforms.uDrizzle.value, atmo ? atmo.drizzle : weather === 'drizzle' ? 1.0 : 0.0, 0.035)
    uniforms.uLightning.value = lightningRef?.current || 0
    if (atmo) {
      tmpTint.set(atmo.backdropTint || '#ffffff')
      uniforms.uTint.value.lerp(tmpTint, 0.04)
      uniforms.uTintStrength.value = THREE.MathUtils.lerp(uniforms.uTintStrength.value, atmo.backdropStrength || 0, 0.04)
    }
  })

  return (
    <mesh position={[0.0, 2.2, -56]} frustumCulled={false}>
      <planeGeometry args={[108, 60.75]} />
      <shaderMaterial
        vertexShader={backdropVert}
        fragmentShader={backdropFrag}
        uniforms={uniforms}
        depthWrite={false}
        fog={false}
        toneMapped={false}
      />
    </mesh>
  )
}

/**
 * Real 3D hero landmark neon signage aligned cleanly over the photorealistic skyline backdrop:
 * - Far-left vertical hot-magenta 新德里 2099 sign (all 4 glyphs clear of navbar & hero pill)
 * - Right-mid glowing holographic portrait screen (neo-tower-ad.jpg) seated on the tall dark skyscraper
 */
function HeroSkylineNeonSigns({ glowTex }) {
  const neoDelhiTex = useMemo(() => createNeoDelhiSignTexture(), [])
  const magentaAdTex = useMemo(() => createMagentaAdTowerTexture(), [])

  useEffect(() => {
    return () => {
      neoDelhiTex.dispose()
      magentaAdTex.dispose()
    }
  }, [neoDelhiTex, magentaAdTex])

  const magFrameHdr = useMemo(() => new THREE.Color('#ff20c8').multiplyScalar(1.48), [])
  const magPulseRef = useRef()
  const rightAdRef = useRef()

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (magPulseRef.current) {
      magPulseRef.current.opacity = 0.14 + 0.03 * Math.sin(t * 2.1)
    }
    if (rightAdRef.current) {
      rightAdRef.current.color.setRGB(1.06 + 0.06 * Math.sin(t * 1.8), 0.94, 1.08)
    }
  })

  return (
    <group>
      {/* 1. Far-Left Vertical Hot-Magenta Sign: 新德里 2099 */}
      <group position={[-13.5, 6.85, -13.5]} rotation={[0, 0.24, 0]}>
        <mesh position={[0, 0, -0.16]}>
          <boxGeometry args={[1.18, 3.65, 0.22]} />
          <meshStandardMaterial color="#120c20" roughness={0.65} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[1.06, 3.48]} />
          <meshBasicMaterial map={neoDelhiTex} color={[1.18, 0.96, 1.16]} toneMapped={false} />
        </mesh>
        <mesh position={[-0.54, 0, 0.038]}><boxGeometry args={[0.04, 3.54, 0.04]} /><meshBasicMaterial color={magFrameHdr} toneMapped={false} /></mesh>
        <mesh position={[0.54, 0, 0.038]}><boxGeometry args={[0.04, 3.54, 0.04]} /><meshBasicMaterial color={magFrameHdr} toneMapped={false} /></mesh>
        <mesh position={[0, 1.77, 0.038]}><boxGeometry args={[1.12, 0.04, 0.04]} /><meshBasicMaterial color={magFrameHdr} toneMapped={false} /></mesh>
        <mesh position={[0, -1.77, 0.038]}><boxGeometry args={[1.12, 0.04, 0.04]} /><meshBasicMaterial color={magFrameHdr} toneMapped={false} /></mesh>
        <mesh position={[0, 0, -0.05]}>
          <planeGeometry args={[3.9, 6.4]} />
          <meshBasicMaterial
            ref={magPulseRef}
            map={glowTex}
            color="#ff20c8"
            transparent
            opacity={0.14}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* 2. Right-Mid Glowing Magenta Holographic Portrait Billboard seated squarely inside tower crown */}
      <group position={[13.9, 13.4, -40.0]} rotation={[0, -0.14, 0]}>
        <mesh position={[0, 0, -0.18]}>
          <boxGeometry args={[2.25, 3.45, 0.24]} />
          <meshStandardMaterial color="#120c24" roughness={0.5} metalness={0.75} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[2.15, 3.25]} />
          <meshBasicMaterial ref={rightAdRef} map={magentaAdTex} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.08]}>
          <planeGeometry args={[5.8, 7.2]} />
          <meshBasicMaterial
            map={glowTex}
            color="#d926cc"
            transparent
            opacity={0.14}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  )
}

export default function SkylineAndTrain({ weather, lightningRef, cameraFxRef, atmosphereRef }) {
  const trafficRef = useRef()
  const flyersRef = useRef()

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const headlightColor = useMemo(() => new THREE.Color('#ffdca0').multiplyScalar(1.25), [])
  const taillightColor = useMemo(() => new THREE.Color('#ff20c8').multiplyScalar(1.38), [])
  const flyerCyanHdr = useMemo(() => new THREE.Color('#00e5ff').multiplyScalar(1.35), [])
  const flyerRedHdr = useMemo(() => new THREE.Color('#ff20c8').multiplyScalar(1.38), [])

  const glowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
    g.addColorStop(0.0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.32, 'rgba(255,255,255,0.42)')
    g.addColorStop(0.7, 'rgba(255,255,255,0.10)')
    g.addColorStop(1.0, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  useEffect(() => () => glowTex.dispose(), [glowTex])

  const trafficData = useMemo(() => {
    let seed = 9001
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    const tiers = [-1.4, -0.3, 0.9, 2.2]
    return Array.from({ length: TRAFFIC_COUNT }, (_, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1
      const y = tiers[idx % tiers.length] + (rand() - 0.5) * 0.4
      return {
        x: (rand() - 0.5) * 96,
        y,
        z: -31 - (idx % 4) * 3.5 - rand() * 2.0,
        speed: (1.35 + rand() * 2.0) * dir,
        len: 1.1 + rand() * 1.9,
        dir,
      }
    })
  }, [])

  const flyerData = useMemo(
    () =>
      Array.from({ length: FLYER_COUNT }, (_, i) => {
        const dir = i % 2 === 0 ? 1 : -1
        return {
          x: i === 0 ? 18.5 : -48 + (i / FLYER_COUNT) * 96,
          baseY: i === 0 ? 10.6 : 7.5 + (i % 4) * 2.8,
          z: i === 0 ? -36 : -30 - (i % 3) * 8,
          speed: (2.8 + (i % 3) * 0.9) * dir,
          phase: i * 1.7,
          dir,
        }
      }),
    []
  )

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

    if (trafficRef.current) {
      for (let i = 0; i < TRAFFIC_COUNT; i += 1) {
        const car = trafficData[i]
        car.x += car.speed * dt
        if (car.x > 52) car.x = -52
        if (car.x < -52) car.x = 52
        dummy.position.set(car.x, car.y, car.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(car.len, 0.055, 0.055)
        dummy.updateMatrix()
        trafficRef.current.setMatrixAt(i, dummy.matrix)
      }
      trafficRef.current.instanceMatrix.needsUpdate = true
    }

    if (flyersRef.current) {
      for (let i = 0; i < FLYER_COUNT; i += 1) {
        const f = flyerData[i]
        f.x += f.speed * dt
        if (f.x > 56) f.x = -56
        if (f.x < -56) f.x = 56
        const y = f.baseY + Math.sin(t * 0.6 + f.phase) * 0.35
        dummy.position.set(f.x, y, f.z)
        dummy.rotation.set(0, 0, Math.sin(t * 0.6 + f.phase) * 0.04 * f.dir)
        dummy.scale.set(0.55, 0.06, 0.14)
        dummy.updateMatrix()
        flyersRef.current.setMatrixAt(i, dummy.matrix)
      }
      flyersRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Photorealistic weather-reactive Night City sunset & storm-cloud skyline backdrop */}
      <CyberBackdrop weather={weather} lightningRef={lightningRef} atmosphereRef={atmosphereRef} />

      {/* Real 3D hero landmark neon signs layered in depth over the skyline */}
      <HeroSkylineNeonSigns glowTex={glowTex} />

      {/* Aerodynamic Neo Delhi 2099 bullet metro & viaduct aligned cleanly behind billboards */}
      <MetroTrain position={[0, 2.15, -27]} cameraFxRef={cameraFxRef} />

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

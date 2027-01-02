import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { skyVertexShader, skyFragmentShader } from './shaders/skyShader.js'
import RooftopEnvironment from './RooftopEnvironment.jsx'
import SkylineAndTrain from './SkylineAndTrain.jsx'
import WeatherEffects from './WeatherEffects.jsx'
import SkyAnimations from './SkyAnimations.jsx'
import CompanionDrone from './CompanionDrone.jsx'
import CameraRig from './CameraRig.jsx'
import PostProcessing from './PostProcessing.jsx'
import { usePageVisible, usePrefersReducedMotion } from '../../hooks/useEnvironment.js'
import { ambientAudio } from '../../utils/ambientAudio.js'
import { resolveAtmosphere } from '../../utils/istTime.js'

function RendererSync({ quality, shadowLightRef }) {
  const { gl } = useThree()
  useEffect(() => {
    const cap = quality === 'high' ? 2 : 1.25
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap))
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 0.98
    gl.outputColorSpace = THREE.SRGBColorSpace
    gl.shadowMap.enabled = true
    gl.shadowMap.type = THREE.PCFSoftShadowMap

    const light = shadowLightRef.current
    if (light) {
      const size = quality === 'high' ? 2048 : 1024
      if (light.shadow.mapSize.x !== size || light.shadow.mapSize.y !== size) {
        light.shadow.mapSize.set(size, size)
        if (light.shadow.map) {
          light.shadow.map.dispose()
          light.shadow.map = null
        }
        light.shadow.needsUpdate = true
      }
    }
  }, [gl, quality, shadowLightRef])
  return null
}

function SkyDome({ weather, lightningRef, atmosphereRef }) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.06, 0.14, -1.0).normalize() },
    }),
    []
  )

  useFrame((state) => {
    const atmo = atmosphereRef?.current
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uStorm.value = THREE.MathUtils.lerp(uniforms.uStorm.value, atmo ? atmo.storm : weather === 'storm' ? 1.0 : 0.0, 0.035)
    uniforms.uDrizzle.value = THREE.MathUtils.lerp(uniforms.uDrizzle.value, atmo ? atmo.drizzle : weather === 'drizzle' ? 1.0 : 0.0, 0.035)
    uniforms.uLightning.value = lightningRef.current
  })

  return (
    <mesh scale={145}>
      <sphereGeometry args={[1, 36, 26]} />
      <shaderMaterial
        vertexShader={skyVertexShader}
        fragmentShader={skyFragmentShader}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  )
}

function LightningController({ weather, lightningRef, cameraFxRef }) {
  const nextStrikeRef = useRef(4.5)
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const fx = cameraFxRef?.current
    // One-shot electric surge from STORM SODA / `thunder` command
    if (fx?.stormLightningPulse > 0) {
      lightningRef.current = Math.max(lightningRef.current, fx.stormLightningPulse)
      fx.shake = Math.max(fx.shake || 0, 0.75)
      fx.stormLightningPulse = 0
      setTimeout(() => ambientAudio.playThunder(), 180)
    }

    if (weather !== 'storm') {
      lightningRef.current = THREE.MathUtils.lerp(lightningRef.current, 0, Math.min(1, dt * 3.8))
      return
    }
    lightningRef.current = Math.max(0, lightningRef.current - dt * 2.4)
    if (state.clock.elapsedTime >= nextStrikeRef.current) {
      lightningRef.current = 0.95
      nextStrikeRef.current = state.clock.elapsedTime + 6.5 + Math.random() * 8
      setTimeout(() => ambientAudio.playThunder(), 350 + Math.random() * 400)
    }
  })
  return null
}

function AtmosphereController({ weather, atmosphereRef, hemiRef, moonRef, rimRef, fogRef, bgRef, gl }) {
  const targetFog = useMemo(() => new THREE.Color('#0b081b'), [])
  const targetSky = useMemo(() => new THREE.Color('#3c3e98'), [])
  const targetGround = useMemo(() => new THREE.Color('#180d22'), [])
  const targetMoon = useMemo(() => new THREE.Color('#7ea4f0'), [])
  const targetRim = useMemo(() => new THREE.Color('#ff762e'), [])
  const checkTimerRef = useRef(0)

  // Refresh IST preset immediately when weather changes, and every 15s during AUTO (IST)
  useEffect(() => {
    atmosphereRef.current = resolveAtmosphere(weather)
  }, [weather, atmosphereRef])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    checkTimerRef.current += dt
    if (weather === 'auto' && checkTimerRef.current > 15) {
      checkTimerRef.current = 0
      atmosphereRef.current = resolveAtmosphere('auto')
    }
    const atmo = atmosphereRef.current
    if (!atmo) return
    const k = Math.min(1, dt * 1.4)

    targetFog.set(atmo.fogColor)
    if (fogRef.current) {
      fogRef.current.color.lerp(targetFog, k)
      fogRef.current.density = THREE.MathUtils.lerp(fogRef.current.density, atmo.fogDensity, k)
    }
    if (bgRef.current) bgRef.current.lerp(targetFog, k)
    if (hemiRef.current) {
      targetSky.set(atmo.hemiSky)
      targetGround.set(atmo.hemiGround)
      hemiRef.current.color.lerp(targetSky, k)
      hemiRef.current.groundColor.lerp(targetGround, k)
      hemiRef.current.intensity = THREE.MathUtils.lerp(hemiRef.current.intensity, atmo.hemiInt, k)
    }
    if (moonRef.current) {
      targetMoon.set(atmo.moonColor)
      moonRef.current.color.lerp(targetMoon, k)
      moonRef.current.intensity = THREE.MathUtils.lerp(moonRef.current.intensity, atmo.moonInt, k)
    }
    if (rimRef.current) {
      targetRim.set(atmo.rimColor)
      rimRef.current.color.lerp(targetRim, k)
      rimRef.current.intensity = THREE.MathUtils.lerp(rimRef.current.intensity, atmo.rimInt, k)
    }
    if (gl) {
      gl.toneMappingExposure = THREE.MathUtils.lerp(gl.toneMappingExposure, atmo.exposure, k * 0.65)
    }
  })
  return null
}

function DiagnosticsSampler({ telemetryRef }) {
  const { gl } = useThree()
  const framesRef = useRef(0)
  const accumRef = useRef(0)
  useEffect(() => {
    const prev = gl.info.autoReset
    gl.info.autoReset = false
    return () => {
      gl.info.autoReset = prev
    }
  }, [gl])
  useFrame((_, delta) => {
    framesRef.current += 1
    accumRef.current += delta
    if (accumRef.current >= 0.35 && telemetryRef?.current) {
      const fx = telemetryRef.current
      fx.fps = Math.min(240, Math.max(1, framesRef.current / Math.max(0.001, accumRef.current)))
      fx.drawCalls = gl.info.render.calls
      fx.triangles = gl.info.render.triangles
      fx.geometries = gl.info.memory.geometries
      fx.textures = gl.info.memory.textures
      framesRef.current = 0
      accumRef.current = 0
    }
    gl.info.reset()
  })
  return null
}

function ShinkaiWorld({
  quality,
  pointerRef,
  weather,
  active,
  activeInspect,
  onInspectVending,
  onInspectBillboard,
  tourActive,
  onTourEnd,
  onTourLabel,
  dronePov,
  telemetryRef,
  dispenseEvent,
  onCollectCan,
  onSelectDiscovery,
  drinkEffectEvent,
  neonPreset = 'default',
  postfxPreset = 'default',
}) {
  const { gl } = useThree()
  const lightningRef = useRef(0)
  const scrollVelRef = useRef(0)
  const moonLightRef = useRef()
  const hemiLightRef = useRef()
  const rimLightRef = useRef()
  const fogRef = useRef()
  const bgRef = useRef()
  const atmosphereRef = useRef(resolveAtmosphere(weather))
  const localFxRef = useRef({
    shake: 0,
    pulse: 0,
    trainLeadX: -20,
    trainMidX: -36,
    tourProgress: 0,
    droneX: -1.15,
    droneY: 3.65,
    droneZ: -0.4,
    droneRotY: 0,
    droneRotZ: 0,
    droneAlt: 3.65,
    droneSpeed: 0,
    droneSpotX: -1.15,
    droneSpotY: 0,
    droneSpotZ: -2.5,
    drinkEffect: { id: null, timer: 0, duration: 9.0 },
    stormLightningPulse: 0,
  })
  const cameraFxRef = telemetryRef || localFxRef

  // Trigger temporary drink effects cleanly when App dispatches a new drink event
  const lastDrinkSeqRef = useRef(0)
  useEffect(() => {
    if (!drinkEffectEvent || !drinkEffectEvent.seq) return
    if (drinkEffectEvent.seq === lastDrinkSeqRef.current) return
    lastDrinkSeqRef.current = drinkEffectEvent.seq
    const fx = cameraFxRef.current
    fx.drinkEffect = { id: drinkEffectEvent.id, timer: 9.0, duration: 9.0 }
    if (drinkEffectEvent.id === 'storm') {
      fx.stormLightningPulse = 0.98
    }
  }, [drinkEffectEvent, cameraFxRef])

  const fogColor = weather === 'storm' ? '#050612' : weather === 'drizzle' ? '#09071a' : '#0b081b'
  const fogDensity = weather === 'storm' ? 0.0205 : weather === 'drizzle' ? 0.0172 : 0.0148
  const shadowSize = quality === 'high' ? 2048 : 1024
  const envRes = quality === 'high' ? 256 : 128

  return (
    <>
      <RendererSync quality={quality} shadowLightRef={moonLightRef} />
      <color ref={bgRef} attach="background" args={[fogColor]} />
      <fogExp2 ref={fogRef} attach="fog" args={[fogColor, fogDensity]} />

      {/* Controlled moody procedural IBL environment map so dark metal & wet concrete keep rich contrast */}
      <Environment
        resolution={envRes}
        frames={1}
        environmentIntensity={weather === 'storm' ? 0.34 : weather === 'drizzle' ? 0.44 : 0.56}
      >
        {/* Deep midnight-indigo zenith */}
        <Lightformer
          form="circle"
          intensity={1.05}
          color="#242266"
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[42, 42, 1]}
        />
        {/* Hot magenta neon city flank bounce on left */}
        <Lightformer
          form="circle"
          intensity={1.65}
          color="#ff20c8"
          position={[-16, 4.5, -8]}
          rotation={[0.15, 0.72, 0]}
          scale={[22, 12, 1]}
        />
        {/* Deep violet mid-atmosphere wash */}
        <Lightformer
          form="circle"
          intensity={1.1}
          color="#6b28cc"
          position={[-8, 7.2, -16]}
          rotation={[0.25, 0.35, 0]}
          scale={[24, 14, 1]}
        />
        {/* Vivid warm orange sunset horizon scattering */}
        <Lightformer
          form="circle"
          intensity={1.95}
          color="#ff762e"
          position={[2, 3.0, -18]}
          rotation={[0, -0.1, 0]}
          scale={[26, 12, 1]}
        />
        {/* Electric cyan urban reflection on right-back flank */}
        <Lightformer
          form="circle"
          intensity={1.85}
          color="#00e5ff"
          position={[14, 3.5, -10]}
          rotation={[0, -0.78, 0]}
          scale={[20, 12, 1]}
        />
        {/* Neon blue left-mid architectural bounce */}
        <Lightformer
          form="circle"
          intensity={1.25}
          color="#1677ff"
          position={[-10, 3.0, -2]}
          rotation={[0, Math.PI / 2.2, 0]}
          scale={[16, 10, 1]}
        />
        {/* Pink-magenta accent on far right */}
        <Lightformer
          form="circle"
          intensity={1.55}
          color="#ff20c8"
          position={[18, 2.2, 2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[16, 10, 1]}
        />
        {/* Subtle cobalt twilight fill on +Z side */}
        <Lightformer
          form="circle"
          intensity={0.95}
          color="#3a4a8f"
          position={[0, 3.2, 18]}
          rotation={[0, Math.PI, 0]}
          scale={[32, 14, 1]}
        />
        {/* Subtle dark violet wet ground bounce */}
        <Lightformer
          form="circle"
          intensity={0.36}
          color="#5c1d4c"
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[32, 32, 1]}
        />
      </Environment>

      <DiagnosticsSampler telemetryRef={cameraFxRef} />
      <SkyDome weather={weather} lightningRef={lightningRef} atmosphereRef={atmosphereRef} />
      <LightningController weather={weather} lightningRef={lightningRef} cameraFxRef={cameraFxRef} />
      <AtmosphereController
        weather={weather}
        atmosphereRef={atmosphereRef}
        hemiRef={hemiLightRef}
        moonRef={moonLightRef}
        rimRef={rimLightRef}
        fogRef={fogRef}
        bgRef={bgRef}
        gl={gl}
      />

      {/* Grounded moody lighting: dark violet-indigo hemisphere + cool blue moonlight shadow key + crisp orange sunset rim */}
      <hemisphereLight
        ref={hemiLightRef}
        args={['#3c3e98', '#180d22', weather === 'storm' ? 0.36 : weather === 'drizzle' ? 0.46 : 0.62]}
      />
      <directionalLight
        ref={moonLightRef}
        position={[-18, 16, -12]}
        intensity={weather === 'storm' ? 0.80 : weather === 'drizzle' ? 1.05 : 1.32}
        color="#7ea4f0"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={20}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={72}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={4}
      />
      {/* Warm orange sunset horizon rim aligned with sky uSunDir ([0.06, 0.14, -1.0]) */}
      <directionalLight
        ref={rimLightRef}
        position={[3, 5.2, -26]}
        intensity={weather === 'storm' ? 0.18 : weather === 'drizzle' ? 0.42 : 0.92}
        color="#ff762e"
      />

      <RooftopEnvironment
        quality={quality}
        weather={weather}
        lightningRef={lightningRef}
        activeInspect={activeInspect}
        onInspectVending={onInspectVending}
        onInspectBillboard={onInspectBillboard}
        cameraFxRef={cameraFxRef}
        atmosphereRef={atmosphereRef}
        dronePov={dronePov}
        dispenseEvent={dispenseEvent}
        onCollectCan={onCollectCan}
        onSelectDiscovery={onSelectDiscovery}
        neonPreset={neonPreset}
      />
      <SkylineAndTrain
        weather={weather}
        fogColor={fogColor}
        fogDensity={fogDensity}
        lightningRef={lightningRef}
        cameraFxRef={cameraFxRef}
        atmosphereRef={atmosphereRef}
      />
      <SkyAnimations quality={quality} weather={weather} />
      <WeatherEffects quality={quality} weather={weather} scrollVelRef={scrollVelRef} />
      <CompanionDrone
        pointerRef={pointerRef}
        active={active}
        activeInspect={activeInspect}
        tourActive={tourActive}
        dronePov={dronePov}
        cameraFxRef={cameraFxRef}
      />
      <CameraRig
        pointerRef={pointerRef}
        scrollVelRef={scrollVelRef}
        active={active}
        activeInspect={activeInspect}
        tourActive={tourActive}
        dronePov={dronePov}
        onTourEnd={onTourEnd}
        onTourLabel={onTourLabel}
        cameraFxRef={cameraFxRef}
      />
      <PostProcessing
        quality={quality}
        cameraFxRef={cameraFxRef}
        postfxPreset={postfxPreset}
        lightningRef={lightningRef}
      />
    </>
  )
}

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

export function ShinkaiFallback({ weather = 'dusk' }) {
  const grad =
    weather === 'storm'
      ? 'linear-gradient(180deg, #050b12 0%, #0d1624 45%, #192232 78%, #071018 100%)'
      : weather === 'drizzle'
        ? 'linear-gradient(180deg, #071018 0%, #121f36 48%, #34344c 76%, #0b1420 100%)'
        : 'linear-gradient(180deg, #071018 0%, #14223d 46%, #593944 68%, #b8664e 79%, #0c1421 100%)'
  return (
    <div
      className="fixed inset-0 z-0 transition-all duration-1000"
      style={{ background: grad, width: '100vw', height: '100dvh' }}
      aria-hidden="true"
    />
  )
}

export default function ShinkaiScene({
  pointerRef,
  weather,
  quality = 'high',
  activeInspect = null,
  onInspectVending,
  onInspectBillboard,
  tourActive = false,
  onTourEnd,
  onTourLabel,
  dronePov = false,
  telemetryRef,
  dispenseEvent = null,
  onCollectCan,
  onSelectDiscovery,
  drinkEffectEvent = null,
  neonPreset = 'default',
  postfxPreset = 'default',
}) {
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const [contextLost, setContextLost] = useState(false)

  useEffect(() => {
    ambientAudio.setWeather(weather)
  }, [weather])

  if (reduced || contextLost) {
    return <ShinkaiFallback weather={weather} />
  }

  const dpr = quality === 'high' ? [1, 2] : [1, 1.25]
  const active = visible && !reduced

  return (
    <SceneErrorBoundary fallback={<ShinkaiFallback weather={weather} />}>
      <div
        className="fixed inset-0 z-0 overflow-hidden"
        style={{ width: '100vw', height: '100dvh', minHeight: '100vh' }}
        aria-hidden="true"
      >
        <Canvas
          shadows="soft"
          camera={{ position: [0.85, 3.65, 3.9], fov: 43.5, near: 0.1, far: 240 }}
          dpr={dpr}
          frameloop={active ? 'always' : 'never'}
          resize={{ scroll: true, debounce: 0 }}
          style={{ width: '100%', height: '100%', display: 'block' }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.14,
            outputColorSpace: THREE.SRGBColorSpace,
            stencil: false,
          }}
          onCreated={({ gl }) => {
            gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.25))
            gl.shadowMap.enabled = true
            gl.shadowMap.type = THREE.PCFSoftShadowMap
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1.14
            gl.outputColorSpace = THREE.SRGBColorSpace
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              setContextLost(true)
            })
          }}
        >
          <Suspense fallback={null}>
            <ShinkaiWorld
              quality={quality}
              pointerRef={pointerRef}
              weather={weather}
              active={active}
              activeInspect={activeInspect}
              onInspectVending={onInspectVending}
              onInspectBillboard={onInspectBillboard}
              tourActive={tourActive}
              onTourEnd={onTourEnd}
              onTourLabel={onTourLabel}
              dronePov={dronePov}
              telemetryRef={telemetryRef}
              dispenseEvent={dispenseEvent}
              onCollectCan={onCollectCan}
              onSelectDiscovery={onSelectDiscovery}
              drinkEffectEvent={drinkEffectEvent}
              neonPreset={neonPreset}
              postfxPreset={postfxPreset}
            />
          </Suspense>
        </Canvas>
        {/* Soft readability scrim behind left-side hero typography without muting the neon skyline */}
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            width: '100vw',
            height: '100dvh',
            background:
              'radial-gradient(ellipse 46% 62% at 19% 50%, rgba(10,8,24,0.52) 0%, rgba(14,9,30,0.22) 56%, transparent 86%)',
          }}
        />
      </div>
    </SceneErrorBoundary>
  )
}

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

function RendererSync({ quality, shadowLightRef }) {
  const { gl } = useThree()
  useEffect(() => {
    const cap = quality === 'high' ? 2 : 1.25
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap))
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.1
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

function SkyDome({ weather, lightningRef }) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uDrizzle: { value: 0 },
      uLightning: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.32, 0.14, -1.0).normalize() },
    }),
    []
  )

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uStorm.value = THREE.MathUtils.lerp(uniforms.uStorm.value, weather === 'storm' ? 1.0 : 0.0, 0.035)
    uniforms.uDrizzle.value = THREE.MathUtils.lerp(uniforms.uDrizzle.value, weather === 'drizzle' ? 1.0 : 0.0, 0.035)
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

function LightningController({ weather, lightningRef }) {
  const nextStrikeRef = useRef(4.5)
  useFrame((state, delta) => {
    if (weather !== 'storm') {
      lightningRef.current = THREE.MathUtils.lerp(lightningRef.current, 0, 0.15)
      return
    }
    lightningRef.current = Math.max(0, lightningRef.current - delta * 2.4)
    if (state.clock.elapsedTime >= nextStrikeRef.current) {
      lightningRef.current = 0.95
      nextStrikeRef.current = state.clock.elapsedTime + 6.5 + Math.random() * 8
      setTimeout(() => ambientAudio.playThunder(), 350 + Math.random() * 400)
    }
  })
  return null
}

function ShinkaiWorld({ quality, pointerRef, weather, active, inspectVending, onInspectVending }) {
  const lightningRef = useRef(0)
  const scrollVelRef = useRef(0)
  const moonLightRef = useRef()

  const fogColor = weather === 'storm' ? '#050811' : weather === 'drizzle' ? '#080c1a' : '#0c1024'
  const fogDensity = weather === 'storm' ? 0.022 : weather === 'drizzle' ? 0.019 : 0.0162
  const shadowSize = quality === 'high' ? 2048 : 1024
  const envRes = quality === 'high' ? 256 : 128

  return (
    <>
      <RendererSync quality={quality} shadowLightRef={moonLightRef} />
      <color attach="background" args={[fogColor]} />
      <fogExp2 attach="fog" args={[fogColor, fogDensity]} />

      {/* Offline procedural IBL environment map matching the Blade Runner 2049 deep-blue + amber sunset rig */}
      <Environment
        resolution={envRes}
        frames={1}
        environmentIntensity={weather === 'storm' ? 0.42 : weather === 'drizzle' ? 0.56 : 0.78}
      >
        {/* Deep cobalt-blue zenith sky dome */}
        <Lightformer
          form="circle"
          intensity={1.35}
          color="#28488c"
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[42, 42, 1]}
        />
        {/* Muted magenta-indigo mid-atmosphere wash */}
        <Lightformer
          form="circle"
          intensity={1.25}
          color="#803d74"
          position={[-10, 6.5, -14]}
          rotation={[0.25, 0.45, 0]}
          scale={[28, 16, 1]}
        />
        {/* Warm orange sunset horizon scattering (aligned with uSunDir on right-back) */}
        <Lightformer
          form="circle"
          intensity={2.25}
          color="#ff8338"
          position={[9, 3.0, -16]}
          rotation={[0, -0.32, 0]}
          scale={[32, 14, 1]}
        />
        {/* Restrained cool cyan urban neon bounce on right flank */}
        <Lightformer
          form="circle"
          intensity={0.95}
          color="#46bce8"
          position={[18, 2.5, 4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[20, 12, 1]}
        />
        {/* Deep-blue twilight city bounce on camera-facing +Z side so rooftop props & train never crush black */}
        <Lightformer
          form="circle"
          intensity={1.35}
          color="#4e74b5"
          position={[0, 3.2, 18]}
          rotation={[0, Math.PI, 0]}
          scale={[34, 16, 1]}
        />
        {/* Subtle warm amber-slate ground bounce */}
        <Lightformer
          form="circle"
          intensity={0.48}
          color="#9e5244"
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
        />
      </Environment>

      <SkyDome weather={weather} lightningRef={lightningRef} />
      <LightningController weather={weather} lightningRef={lightningRef} />

      {/* Motivated lighting: deep cobalt-blue ambient sky + cool blue moonlight shadow key + warm orange sunset rim */}
      <hemisphereLight
        args={['#355ca8', '#221820', weather === 'storm' ? 0.42 : weather === 'drizzle' ? 0.56 : 0.78]}
      />
      <directionalLight
        ref={moonLightRef}
        position={[-20, 16, -12]}
        intensity={weather === 'storm' ? 0.85 : weather === 'drizzle' ? 1.18 : 1.50}
        color="#8fb4f0"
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
      {/* Warm orange sunset horizon key aligned EXACTLY with sky uSunDir ([0.32, 0.14, -1.0]) */}
      <directionalLight
        position={[18, 5.2, -26]}
        intensity={weather === 'storm' ? 0.18 : weather === 'drizzle' ? 0.42 : 0.92}
        color="#ff7a36"
      />

      <RooftopEnvironment
        quality={quality}
        weather={weather}
        lightningRef={lightningRef}
        onInspectVending={onInspectVending}
      />
      <SkylineAndTrain
        weather={weather}
        fogColor={fogColor}
        fogDensity={fogDensity}
        lightningRef={lightningRef}
      />
      <SkyAnimations quality={quality} weather={weather} />
      <WeatherEffects quality={quality} weather={weather} scrollVelRef={scrollVelRef} />
      <CompanionDrone pointerRef={pointerRef} active={active} inspectVending={inspectVending} />
      <CameraRig
        pointerRef={pointerRef}
        scrollVelRef={scrollVelRef}
        active={active}
        inspectVending={inspectVending}
      />
      <PostProcessing quality={quality} />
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
  inspectVending = false,
  onInspectVending,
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
          camera={{ position: [0.4, 2.35, 6.2], fov: 46, near: 0.1, far: 240 }}
          dpr={dpr}
          frameloop={active ? 'always' : 'never'}
          resize={{ scroll: true, debounce: 0 }}
          style={{ width: '100%', height: '100%', display: 'block' }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.06,
            outputColorSpace: THREE.SRGBColorSpace,
            stencil: false,
          }}
          onCreated={({ gl }) => {
            gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.25))
            gl.shadowMap.enabled = true
            gl.shadowMap.type = THREE.PCFSoftShadowMap
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1.06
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
              inspectVending={inspectVending}
              onInspectVending={onInspectVending}
            />
          </Suspense>
        </Canvas>
        {/* Subtle readability scrim behind left-side hero typography */}
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            width: '100vw',
            height: '100dvh',
            background:
              'radial-gradient(ellipse 56% 78% at 18% 48%, rgba(6,12,22,0.68) 0%, rgba(7,14,26,0.34) 52%, transparent 82%)',
          }}
        />
      </div>
    </SceneErrorBoundary>
  )
}

import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skyVertexShader, skyFragmentShader } from './shaders/skyShader.js'
import RooftopEnvironment from './RooftopEnvironment.jsx'
import SkylineAndTrain from './SkylineAndTrain.jsx'
import WeatherEffects from './WeatherEffects.jsx'
import SkyAnimations from './SkyAnimations.jsx'
import CompanionDrone from './CompanionDrone.jsx'
import CameraRig from './CameraRig.jsx'
import { usePageVisible, usePrefersReducedMotion, useQualityTier } from '../../hooks/useEnvironment.js'
import { ambientAudio } from '../../utils/ambientAudio.js'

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
    uniforms.uStorm.value = THREE.MathUtils.lerp(
      uniforms.uStorm.value,
      weather === 'storm' ? 1.0 : 0.0,
      0.035
    )
    uniforms.uDrizzle.value = THREE.MathUtils.lerp(
      uniforms.uDrizzle.value,
      weather === 'drizzle' ? 1.0 : 0.0,
      0.035
    )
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

function ShinkaiWorld({ tier, pointerRef, weather, active }) {
  const lightningRef = useRef(0)
  const scrollVelRef = useRef(0)
  const fogColor = weather === 'storm' ? '#121a29' : weather === 'drizzle' ? '#1c263d' : '#232e47'

  return (
    <>
      <color attach="background" args={[fogColor]} />
      <fogExp2 attach="fog" args={[fogColor, weather === 'storm' ? 0.017 : 0.012]} />

      <SkyDome weather={weather} lightningRef={lightningRef} />
      <LightningController weather={weather} lightningRef={lightningRef} />

      <hemisphereLight args={['#8fb2e6', '#2a2230', weather === 'storm' ? 0.58 : 0.95]} />
      <directionalLight
        position={[18, 12, -28]}
        intensity={weather === 'storm' ? 0.9 : 2.15}
        color={weather === 'storm' ? '#8eb4f0' : '#ff9970'}
      />
      <directionalLight position={[-14, 9, 12]} intensity={0.82} color="#67d5ff" />
      <ambientLight intensity={weather === 'storm' ? 0.28 : 0.4} color="#b9c8e8" />

      <RooftopEnvironment tier={tier} weather={weather} lightningRef={lightningRef} />
      <SkylineAndTrain weather={weather} fogColor={fogColor} lightningRef={lightningRef} />
      <SkyAnimations weather={weather} />
      <WeatherEffects tier={tier} weather={weather} scrollVelRef={scrollVelRef} />
      <CompanionDrone pointerRef={pointerRef} active={active} />
      <CameraRig pointerRef={pointerRef} scrollVelRef={scrollVelRef} active={active} />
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
      ? 'linear-gradient(180deg, #0a101b 0%, #151f33 45%, #2e2a3b 78%, #101724 100%)'
      : weather === 'drizzle'
        ? 'linear-gradient(180deg, #101a2e 0%, #202d48 48%, #5e4c63 76%, #162033 100%)'
        : 'linear-gradient(180deg, #101a2e 0%, #233152 46%, #8e5259 68%, #e88462 79%, #182339 100%)'
  return (
    <div
      className="fixed inset-0 z-0 transition-all duration-1000"
      style={{ background: grad, width: '100vw', height: '100dvh' }}
      aria-hidden="true"
    />
  )
}

export default function ShinkaiScene({ pointerRef, weather }) {
  const tier = useQualityTier()
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const [contextLost, setContextLost] = useState(false)

  useEffect(() => {
    ambientAudio.setWeather(weather)
  }, [weather])

  if (reduced || contextLost) {
    return <ShinkaiFallback weather={weather} />
  }

  const dpr = tier === 'high' ? [1, 1.5] : tier === 'mid' ? [1, 1.2] : 1
  const active = visible && !reduced

  return (
    <SceneErrorBoundary fallback={<ShinkaiFallback weather={weather} />}>
      <div
        className="fixed inset-0 z-0 overflow-hidden"
        style={{ width: '100vw', height: '100dvh', minHeight: '100vh' }}
        aria-hidden="true"
      >
        <Canvas
          camera={{ position: [0.4, 2.35, 6.2], fov: 46, near: 0.1, far: 240 }}
          dpr={dpr}
          frameloop={active ? 'always' : 'never'}
          resize={{ scroll: true, debounce: 0 }}
          style={{ width: '100%', height: '100%', display: 'block' }}
          gl={{
            antialias: tier !== 'low',
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
            stencil: false,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              setContextLost(true)
            })
          }}
        >
          <Suspense fallback={null}>
            <ShinkaiWorld tier={tier} pointerRef={pointerRef} weather={weather} active={active} />
          </Suspense>
        </Canvas>
        {/* Soft dusk readability scrim so HTML typography always stays razor crisp */}
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            width: '100vw',
            height: '100dvh',
            background:
              'radial-gradient(ellipse 52% 72% at 16% 48%, rgba(10,16,30,0.52) 0%, rgba(10,16,30,0.18) 58%, transparent 85%), linear-gradient(180deg, rgba(12,19,35,0.2) 0%, rgba(14,22,38,0.08) 42%, rgba(11,17,31,0.46) 100%)',
          }}
        />
      </div>
    </SceneErrorBoundary>
  )
}

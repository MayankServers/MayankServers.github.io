import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// Subtle cinema split-tone grading + Phase 3/4 reactive color grades (Matrix, Blade Runner, Cinematic)
// + lightning/train/transition/glitch chromatic aberration + vignette.
const CinemaVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.34 },
    uPulse: { value: 0.0 },
    uGlitch: { value: 0.0 },
    uTime: { value: 0.0 },
    uMatrix: { value: 0.0 },
    uBladeRunner: { value: 0.0 },
    uCinematic: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform float uPulse;
    uniform float uGlitch;
    uniform float uTime;
    uniform float uMatrix;
    uniform float uBladeRunner;
    uniform float uCinematic;
    varying vec2 vUv;

    float hash11(float p) {
      return fract(sin(p * 127.1) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      // Controlled short glitch horizontal slice offset when triggered by terminal glitch command
      if (uGlitch > 0.01) {
        float row = floor(uv.y * 28.0);
        float shift = (hash11(row + floor(uTime * 36.0)) - 0.5) * 0.045 * uGlitch;
        uv.x = clamp(uv.x + shift * step(0.55, hash11(row * 1.9 + uTime)), 0.0, 1.0);
      }

      vec2 center = uv - 0.5;
      float dist = length(center) * 1.414;
      // Lightning / metro / fast-scroll / glitch chromatic edge separation (returns smoothly to 0)
      float ca = (uPulse * 0.0052 + uGlitch * 0.011) * smoothstep(0.12, 1.25, dist);
      vec2 caOff = center * ca;
      float r = texture2D(tDiffuse, uv + caOff).r;
      vec4 texel = texture2D(tDiffuse, uv);
      float b = texture2D(tDiffuse, uv - caOff).b;
      vec3 col = vec3(r, texel.g, b);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // Base cyberpunk dusk split-tone
      vec3 shadowTint = vec3(0.88, 0.89, 1.06);
      vec3 highlightTint = vec3(1.06, 0.98, 0.92);
      col *= mix(shadowTint, highlightTint, smoothstep(0.06, 0.65, lum));
      col = max(vec3(0.0), mix(vec3(lum), col, 1.09));

      // Matrix emerald phosphor grade
      vec3 matrixCol = vec3(col.r * 0.42, col.g * 1.24 + lum * 0.14, col.b * 0.52);
      float mScan = 0.95 + 0.05 * sin(uv.y * 420.0 + uTime * 10.0);
      col = mix(col, matrixCol * mScan, uMatrix);

      // Blade Runner amber/cyan/magenta high-contrast grade
      vec3 brShadow = vec3(0.76, 0.96, 1.18);
      vec3 brHigh = vec3(1.24, 0.94, 0.78);
      vec3 brCol = col * mix(brShadow, brHigh, smoothstep(0.12, 0.68, lum));
      brCol = mix(vec3(lum), brCol, 1.22);
      col = mix(col, brCol, uBladeRunner);

      // Cinematic deep-teal & warm-gold filmic grade
      vec3 cinShadow = vec3(0.82, 0.93, 1.04);
      vec3 cinHigh = vec3(1.12, 1.01, 0.86);
      vec3 cinCol = col * mix(cinShadow, cinHigh, smoothstep(0.10, 0.72, lum));
      cinCol = pow(max(cinCol, vec3(0.0)), vec3(1.06));
      col = mix(col, cinCol, uCinematic);

      // Subtle luminance pulse on lightning/glitch peaks
      col *= 1.0 + uPulse * 0.045 + uGlitch * 0.06;

      // Gentle filmic toe darkening to prevent milky washed-out shadows
      col = pow(max(col, vec3(0.0)), vec3(1.04));
      float vig = smoothstep(0.60, 1.42, dist);
      float vigAmt = uStrength + uPulse * 0.08 + uCinematic * 0.12;
      col *= 1.0 - vig * vigAmt;
      gl_FragColor = vec4(col, texel.a);
    }
  `,
}

/**
 * Linear HDR EffectComposer pipeline:
 * RenderPass -> Controlled UnrealBloomPass -> Reactive Grade+CA+Vignette -> OutputPass (ACES + sRGB).
 */
export default function PostProcessing({ quality, cameraFxRef, postfxPreset = 'default', lightningRef }) {
  const { gl, scene, camera, size } = useThree()

  const pipeline = useMemo(() => {
    const dpr = gl.getPixelRatio()
    const w = Math.max(1, Math.floor(size.width * dpr))
    const h = Math.max(1, Math.floor(size.height * dpr))

    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      colorSpace: THREE.LinearSRGBColorSpace,
      depthBuffer: true,
      stencilBuffer: false,
    })

    const composer = new EffectComposer(gl, rt)
    composer.setPixelRatio(dpr)
    composer.setSize(size.width, size.height)

    const renderPass = new RenderPass(scene, camera)
    const bloomRes =
      quality === 'high'
        ? new THREE.Vector2(size.width, size.height)
        : new THREE.Vector2(Math.max(1, Math.floor(size.width / 2)), Math.max(1, Math.floor(size.height / 2)))
    const bloomPass = new UnrealBloomPass(bloomRes, quality === 'high' ? 0.28 : quality === 'low' ? 0.14 : 0.22, 0.36, 0.95)
    const vignettePass = new ShaderPass(CinemaVignetteShader)
    vignettePass.uniforms.uStrength.value = 0.30
    const outputPass = new OutputPass()

    composer.addPass(renderPass)
    composer.addPass(bloomPass)
    composer.addPass(vignettePass)
    composer.addPass(outputPass)

    return { composer, bloomPass, vignettePass, rt }
    // Rebuild cleanly when quality tier toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, quality])

  useEffect(() => {
    const dpr = gl.getPixelRatio()
    pipeline.composer.setPixelRatio(dpr)
    pipeline.composer.setSize(size.width, size.height)
    const bx = quality === 'high' ? size.width : Math.max(1, Math.floor(size.width / 2))
    const by = quality === 'high' ? size.height : Math.max(1, Math.floor(size.height / 2))
    pipeline.bloomPass.setSize(bx, by)
  }, [pipeline, gl, size.width, size.height, quality])

  useEffect(() => {
    return () => {
      pipeline.bloomPass.dispose()
      pipeline.vignettePass.dispose?.()
      pipeline.rt.dispose()
      pipeline.composer.dispose()
    }
  }, [pipeline])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const u = pipeline.vignettePass.uniforms
    u.uTime.value = state.clock.elapsedTime
    const fx = cameraFxRef?.current
    const lightBoost = (lightningRef?.current || 0) * 0.72
    if (fx) {
      const shakeBoost = (fx.shake || 0) * 0.48
      u.uPulse.value = Math.min(1.0, (fx.pulse || 0) + shakeBoost + lightBoost)
      fx.glitch = Math.max(0, (fx.glitch || 0) - dt * 1.45)
      u.uGlitch.value = fx.glitch
    } else {
      u.uPulse.value = Math.min(1.0, lightBoost)
    }

    const k = Math.min(1, dt * 4.5)
    u.uMatrix.value = THREE.MathUtils.lerp(u.uMatrix.value, postfxPreset === 'matrix' ? 1.0 : 0.0, k)
    u.uBladeRunner.value = THREE.MathUtils.lerp(u.uBladeRunner.value, postfxPreset === 'blade-runner' ? 1.0 : 0.0, k)
    u.uCinematic.value = THREE.MathUtils.lerp(u.uCinematic.value, postfxPreset === 'cinematic' ? 1.0 : 0.0, k)

    pipeline.composer.render()
  }, 1)

  return null
}

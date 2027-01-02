import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// Subtle cinema split-tone grading (cool indigo-purple shadows, warm sunset highlights) + chromatic transition pulse + vignette.
const CinemaVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.34 },
    uPulse: { value: 0.0 },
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
    varying vec2 vUv;
    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center) * 1.414;
      // Subtle radial chromatic edge pulse only during fast transitions / train flyby peak
      float ca = uPulse * 0.0045 * smoothstep(0.15, 1.25, dist);
      vec2 caOff = center * ca;
      float r = texture2D(tDiffuse, vUv + caOff).r;
      vec4 texel = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, vUv - caOff).b;
      vec3 col = vec3(r, texel.g, b);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Deep gritty cyberpunk split-tone: rich indigo shadows, warm sunset orange highlights, crisp contrast
      vec3 shadowTint = vec3(0.88, 0.89, 1.06);
      vec3 highlightTint = vec3(1.06, 0.98, 0.92);
      col *= mix(shadowTint, highlightTint, smoothstep(0.06, 0.65, lum));
      col = max(vec3(0.0), mix(vec3(lum), col, 1.09));
      // Gentle filmic toe darkening to prevent milky washed-out shadows
      col = pow(max(col, vec3(0.0)), vec3(1.04));
      float vig = smoothstep(0.60, 1.42, dist);
      col *= 1.0 - vig * (uStrength + uPulse * 0.08);
      gl_FragColor = vec4(col, texel.a);
    }
  `,
}

/**
 * Linear HDR EffectComposer pipeline:
 * RenderPass -> Controlled UnrealBloomPass (crisp neon glow without clipping) -> Grade+Vignette -> OutputPass (ACES + sRGB).
 */
export default function PostProcessing({ quality, cameraFxRef }) {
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
    const bloomPass = new UnrealBloomPass(bloomRes, quality === 'high' ? 0.28 : 0.22, 0.36, 0.95)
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

  useFrame(() => {
    const fx = cameraFxRef?.current
    if (fx) {
      const shakeBoost = (fx.shake || 0) * 0.45
      pipeline.vignettePass.uniforms.uPulse.value = Math.min(1.0, (fx.pulse || 0) + shakeBoost)
    }
    pipeline.composer.render()
  }, 1)

  return null
}

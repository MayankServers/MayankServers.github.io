import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// Multiplicative lens vignette so edges deepen into cinema shadow (never washes gray).
const CinemaVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.38 },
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
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      float dist = length(vUv - 0.5) * 1.414;
      float vig = smoothstep(0.56, 1.38, dist);
      texel.rgb *= 1.0 - vig * uStrength;
      gl_FragColor = texel;
    }
  `,
}

/**
 * Linear HDR EffectComposer pipeline:
 * RenderPass -> Selective UnrealBloomPass (threshold 0.88, strength 0.32, radius 0.26) -> Vignette -> OutputPass (ACES + sRGB).
 */
export default function PostProcessing({ quality }) {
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
    // Selective threshold (0.88) + soft radius (0.26) & strength (0.32) eliminate muddy haze around mid-bright windows
    const bloomPass = new UnrealBloomPass(bloomRes, 0.32, 0.26, 0.88)
    const vignettePass = new ShaderPass(CinemaVignetteShader)
    vignettePass.uniforms.uStrength.value = 0.34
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
    pipeline.composer.render()
  }, 1)

  return null
}

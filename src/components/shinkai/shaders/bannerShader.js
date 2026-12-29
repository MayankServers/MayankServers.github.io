export const bannerVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    // Pin the top edge (uv.y == 1.0), flutter the lower tail
    float pin = 1.0 - uv.y;
    float wave = sin(uv.y * 5.2 - uTime * (2.6 + uWind * 3.2)) * 0.08
               + sin(uv.x * 4.0 + uTime * (1.8 + uWind * 2.0)) * 0.03;
    p.z += wave * pin * (0.65 + uWind * 1.15);
    p.x += sin(uTime * 1.9 + uv.y * 3.0) * 0.025 * pin * (0.6 + uWind);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

export const bannerFragmentShader = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  void main() {
    vec3 col = mix(uColorB, uColorA, vUv.y);
    float stripe = step(0.45, fract(vUv.y * 6.0)) * 0.12;
    col += stripe;
    // Clean woven edge border
    float edge = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
    gl_FragColor = vec4(col * (0.85 + 0.15 * edge), 0.94);
  }
`

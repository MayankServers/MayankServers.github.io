export const hologramVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`

export const hologramFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.6);
    float scan = 0.88 + 0.12 * sin(vUv.y * 140.0 + uTime * 3.5);
    float sweep = smoothstep(0.08, 0.0, abs(fract((vUv.x * 0.6 + vUv.y * 0.4) - uTime * 0.14) - 0.5));
    vec3 col = mix(uColor, uAccent, vUv.y * 0.6 + fresnel * 0.4);
    col += uAccent * sweep * 0.35;
    float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x)
               * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
    float border = (1.0 - edge) * 0.75;
    float alpha = (uOpacity * scan + fresnel * 0.35 + border * 0.6 + sweep * 0.12);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`

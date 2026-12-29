export const puddleRippleVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const puddleRippleFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float rippleRing(vec2 uv, float scale, float speed, float seedOffset) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 local = fract(g) - 0.5;
    float rnd = hash(id + seedOffset);
    float t = fract(uTime * speed + rnd * 10.0);
    vec2 center = (vec2(hash(id + 3.1), hash(id + 7.4)) - 0.5) * 0.48;
    float d = length(local - center);
    float radius = t * 0.46;
    float ring = smoothstep(0.032, 0.0, abs(d - radius)) * (1.0 - t) * step(0.32, rnd);
    return ring;
  }

  void main() {
    if (uIntensity < 0.02) discard;
    float r1 = rippleRing(vUv, 9.0, 0.65, 1.0);
    float r2 = rippleRing(vUv, 15.0, 0.92, 17.3);
    float ring = clamp(r1 + r2 * 0.7, 0.0, 1.0);

    // Mask toward center rooftop puddle zones
    float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x)
                   * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);

    vec3 col = mix(vec3(0.45, 0.82, 1.0), vec3(1.0, 0.64, 0.48), vUv.y);
    float alpha = ring * edgeFade * uIntensity * 0.45;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

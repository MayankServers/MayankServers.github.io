export const puddleRippleVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

export const puddleRippleFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uStorm;
  uniform float uDrizzle;
  uniform float uLightning;
  uniform float uOnlyRings;
  uniform sampler2D uRoughMap;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float rippleRing(vec2 uv, float scale, float speed, float seedOffset) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 local = fract(g) - 0.5;
    float rnd = hash(id + seedOffset);
    float t = fract(uTime * speed + rnd * 10.0);
    vec2 center = (vec2(hash(id + 3.1), hash(id + 7.4)) - 0.5) * 0.46;
    float d = length(local - center);
    float radius = t * 0.45;
    return smoothstep(0.032, 0.0, abs(d - radius)) * (1.0 - t) * step(0.30, rnd);
  }

  void main() {
    // Low roughness in roughnessMap = irregular rain puddle (0.05), high = dry concrete/asphalt (0.86)
    float roughVal = texture2D(uRoughMap, vUv).r;
    float puddle = smoothstep(0.46, 0.08, roughVal);

    float r1 = rippleRing(vUv * vec2(2.4, 1.35), 14.0, 0.65, 1.0);
    float r2 = rippleRing(vUv * vec2(2.4, 1.35), 22.0, 0.92, 17.3);
    float ring = clamp(r1 + r2 * 0.65, 0.0, 1.0) * puddle;

    float edgeFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x)
                   * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);

    // High tier uses real MeshReflectorMaterial beneath — only draw delicate raindrop ripples inside puddles
    if (uOnlyRings > 0.5) {
      vec3 ringCol = mix(vec3(0.55, 0.72, 1.0), vec3(1.0, 0.66, 0.40), vUv.y);
      gl_FragColor = vec4(ringCol * ring * uIntensity * 0.42, ring * uIntensity * 0.36 * edgeFade);
      return;
    }

    // Medium tier restrained single-pass wet puddle reflections matching Neo Delhi 2099 dusk lights
    float waveWarp = (sin(vWorldPos.z * 5.2 + uTime * 1.9) * 0.03 + ring * 0.08) * (0.25 + uIntensity * 0.65);
    float horizonFactor = clamp(smoothstep(-9.0, 7.0, vWorldPos.z), 0.0, 1.0);
    vec3 skyLow = mix(vec3(0.32, 0.13, 0.07), vec3(0.04, 0.06, 0.10), uStorm * 0.85 + uDrizzle * 0.35);
    vec3 skyHigh = mix(vec3(0.04, 0.028, 0.095), vec3(0.01, 0.014, 0.028), uStorm * 0.85);
    vec3 skyRefl = mix(skyLow, skyHigh, horizonFactor) + vec3(0.45, 0.58, 0.96) * uLightning * 0.45;

    // Soft distant light streaks restricted strictly inside standing puddles
    float streakCoord = (vWorldPos.x + waveWarp) * 0.72;
    float colId = floor(streakCoord);
    float localX = fract(streakCoord) - 0.5;
    float colSeed = hash(vec2(colId, 4.7));
    float cityGlow = smoothstep(0.34, 0.06, abs(localX)) * step(0.54, colSeed) * (0.45 + 0.55 * sin(vWorldPos.z * 2.2 + colSeed * 19.0));
    vec3 cityTint = fract(colSeed * 7.3) < 0.55
      ? vec3(1.0, 0.62, 0.32)
      : vec3(0.38, 0.78, 1.0);

    // Real local practical light spills (kiosk doorway on left, vending machine on right)
    float kioskSpill = exp(-length((vWorldPos.xz - vec2(-4.4, -4.6)) * vec2(0.34, 0.28)));
    float vendSpill = exp(-length((vWorldPos.xz - vec2(6.8, -4.4)) * vec2(0.36, 0.28)));
    vec3 localGlow = vec3(1.0, 0.68, 0.34) * kioskSpill * 0.52
                   + mix(vec3(1.0, 0.46, 0.28), vec3(0.36, 0.82, 1.0), 0.45) * vendSpill * 0.46;

    vec3 col = skyRefl * puddle * 0.52
             + cityTint * cityGlow * puddle * 0.32
             + localGlow * puddle * 0.72
             + mix(vec3(0.52, 0.72, 1.0), vec3(1.0, 0.64, 0.38), vUv.y) * ring * uIntensity * 0.36;

    float alpha = clamp(
      puddle * (0.50 + cityGlow * 0.14 + (kioskSpill + vendSpill) * 0.24 + ring * uIntensity * 0.34),
      0.0,
      0.72
    );

    gl_FragColor = vec4(col, alpha * edgeFade);
  }
`

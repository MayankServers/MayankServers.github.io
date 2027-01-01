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
    // Low roughness in roughnessMap = mirror puddle (0.04–0.07), high = tar-and-gravel (0.84–0.93)
    float roughVal = texture2D(uRoughMap, vUv * vec2(2.0, 1.2)).r;
    float puddle = smoothstep(0.50, 0.08, roughVal);

    float r1 = rippleRing(vUv * vec2(1.8, 1.0), 11.5, 0.72, 1.0);
    float r2 = rippleRing(vUv * vec2(1.8, 1.0), 19.0, 1.05, 17.3);
    float ring = clamp(r1 + r2 * 0.75, 0.0, 1.0) * (0.25 + 0.75 * puddle);

    float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
                   * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);

    // High tier uses real MeshReflectorMaterial beneath — only draw delicate raindrop ripple rings here
    if (uOnlyRings > 0.5) {
      vec3 ringCol = mix(vec3(0.45, 0.78, 1.0), vec3(1.0, 0.68, 0.48), vUv.y);
      gl_FragColor = vec4(ringCol * ring * uIntensity * 0.55, ring * uIntensity * 0.48 * edgeFade);
      return;
    }

    // Medium tier fast single-pass puddle sheen matching our darker cinematic atmosphere
    float waveWarp = (sin(vWorldPos.z * 6.0 + uTime * 2.4) * 0.05 + ring * 0.1) * (0.25 + uIntensity * 0.75);
    float horizonFactor = clamp(smoothstep(-8.0, 9.0, vWorldPos.z), 0.0, 1.0);
    vec3 skyLow = mix(vec3(0.28, 0.12, 0.08), vec3(0.05, 0.08, 0.12), uStorm * 0.85 + uDrizzle * 0.35);
    vec3 skyHigh = mix(vec3(0.015, 0.032, 0.068), vec3(0.008, 0.015, 0.028), uStorm * 0.85);
    vec3 skyRefl = mix(skyLow, skyHigh, horizonFactor) + vec3(0.45, 0.68, 0.96) * uLightning * 0.55;

    float colCoord = (vWorldPos.x + waveWarp) * 1.45;
    float colId = floor(colCoord);
    float localX = fract(colCoord) - 0.5;
    float colSeed = hash(vec2(colId, 4.7));
    float rowBands = 0.45 + 0.55 * sin(vWorldPos.z * (4.2 + colSeed * 3.0) + colSeed * 19.0 + uTime * 0.8);
    float winCol = smoothstep(0.24, 0.04, abs(localX)) * step(0.44, colSeed) * rowBands;
    vec3 winColTint = fract(colSeed * 7.3) < 0.52
      ? vec3(1.0, 0.72, 0.40)
      : (fract(colSeed * 7.3) < 0.84 ? vec3(0.40, 0.82, 1.0) : vec3(1.0, 0.45, 0.30));

    float trainX = -58.0 + fract(uTime * 0.068) * 116.0;
    float trainDistX = abs(vWorldPos.x - (trainX - 9.0));
    float trainMask = smoothstep(13.0, 2.0, trainDistX) * smoothstep(-9.0, -3.5, vWorldPos.z) * smoothstep(5.5, -1.5, vWorldPos.z);
    vec3 trainRefl = mix(vec3(1.0, 0.78, 0.42), vec3(1.0, 0.44, 0.28), 0.25) * trainMask * 0.48;

    float kioskSpill = exp(-length((vWorldPos.xz - vec2(-4.4, -4.6)) * vec2(0.32, 0.24)));
    float vendSpill = exp(-length((vWorldPos.xz - vec2(6.8, -4.4)) * vec2(0.38, 0.26)));
    vec3 localGlow = vec3(1.0, 0.74, 0.42) * kioskSpill * 0.48
                   + mix(vec3(1.0, 0.48, 0.32), vec3(0.36, 0.80, 1.0), 0.4) * vendSpill * 0.42;

    vec3 col = skyRefl * puddle * 0.48
             + winColTint * winCol * (0.20 + puddle * 0.48)
             + trainRefl * (0.2 + puddle * 0.7)
             + localGlow * (0.3 + puddle * 0.65)
             + mix(vec3(0.42, 0.78, 1.0), vec3(1.0, 0.62, 0.42), vUv.y) * ring * uIntensity * 0.5;

    float alpha = clamp(
      puddle * 0.54 + winCol * 0.2 + trainMask * 0.16 + (kioskSpill + vendSpill) * 0.22 + ring * uIntensity * 0.45,
      0.0,
      0.8
    );

    gl_FragColor = vec4(col, alpha * edgeFade);
  }
`

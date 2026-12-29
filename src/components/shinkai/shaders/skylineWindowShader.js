export const skylineWindowVertexShader = /* glsl */ `
  attribute vec3 aTowerColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying vec3 vTowerColor;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    vTowerColor = aTowerColor;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

export const skylineWindowFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying vec3 vTowerColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    // Only put windows on vertical walls, keep rooftops dark slate
    float isSide = 1.0 - step(0.65, abs(vNormal.y));
    float cols = mix(7.0, 14.0, fract(vSeed * 13.7));
    float rows = mix(18.0, 42.0, fract(vSeed * 27.3));

    vec2 cell = floor(vec2(vUv.x * cols, vUv.y * rows));
    vec2 cellUv = fract(vec2(vUv.x * cols, vUv.y * rows));

    float winMask =
      step(0.18, cellUv.x) * step(cellUv.x, 0.82) *
      step(0.24, cellUv.y) * step(cellUv.y, 0.78);

    float rnd = hash(cell + floor(vSeed * 100.0));
    float litProb = 0.24 + uStorm * 0.08;
    float lit = step(1.0 - litProb, rnd) * winMask * isSide;

    // Slight slow breathing/flicker on a small fraction of rooms
    float flicker = step(0.95, rnd) * step(0.65, sin(uTime * 1.4 + rnd * 50.0));
    lit *= (1.0 - flicker * 0.35);

    // Palette-matched room lights: warm tungsten, soft sky-cyan, rare coral accent
    vec3 tungsten = vec3(1.0, 0.81, 0.49);
    vec3 cyanWin = vec3(0.42, 0.83, 1.0);
    vec3 coralWin = vec3(1.0, 0.48, 0.36);

    float tint = fract(rnd * 71.3);
    vec3 winColor = tint < 0.68 ? tungsten : (tint < 0.92 ? cyanWin : coralWin);

    // Warm sunset rim fading near the horizon + roof edge glow strip
    float heightShade = smoothstep(0.0, 1.0, vUv.y);
    vec3 baseCol = vTowerColor * mix(0.62, 1.05, heightShade);
    float duskBounce = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.45, vUv.y) * (1.0 - uStorm * 0.55);
    baseCol += vec3(0.32, 0.16, 0.16) * duskBounce * 0.22;

    // Subtle rooftop beacon trim strip on select towers
    float topStrip = step(0.985, vUv.y) * isSide * step(0.58, vSeed);
    vec3 stripCol = fract(vSeed * 3.1) > 0.5 ? vec3(1.0, 0.52, 0.38) : vec3(0.40, 0.84, 1.0);

    vec3 col = baseCol + winColor * lit * (0.7 + fract(rnd * 19.0) * 0.62) + stripCol * topStrip * 0.78;

    // Exponential atmospheric perspective fog matched to scene
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`

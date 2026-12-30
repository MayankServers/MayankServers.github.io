export const skylineWindowVertexShader = /* glsl */ `
  attribute vec3 aTowerColor;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying vec3 vTowerColor;
  varying vec2 vScaleXZ;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    vTowerColor = aTowerColor;
    vScaleXZ = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

export const skylineWindowFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform float uDrizzle;
  uniform float uLightning;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform sampler2D uFacadeMap;
  uniform sampler2D uEmissiveMap;
  uniform sampler2D uRoughMap;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying vec3 vTowerColor;
  varying vec2 vScaleXZ;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    float isSide = 1.0 - step(0.65, abs(N.y));

    // Tile procedural brutalist concrete + rusted cladding + ~40% dark window atlas
    float repeatX = max(1.0, floor(vScaleXZ.x * 0.24 + 0.5));
    float repeatY = max(1.0, floor(vScaleXZ.y * 0.08 + 0.5));
    vec2 tiledUv = vec2(vUv.x * repeatX + vSeed, vUv.y * repeatY + fract(vSeed * 7.1));

    vec3 facadeBase = texture2D(uFacadeMap, tiledUv).rgb * vTowerColor * 2.15;
    vec3 winEmissive = texture2D(uEmissiveMap, tiledUv).rgb;
    float roughVal = texture2D(uRoughMap, tiledUv).r;
    float isGlass = smoothstep(0.45, 0.16, roughVal) * isSide;

    // Motivated cool moonlight key + subtle midnight-blue sky bounce
    vec3 moonDir = normalize(vec3(0.46, 0.34, -0.45));
    vec3 duskRimDir = normalize(vec3(-0.35, 0.18, -1.0));
    float ndlMoon = max(dot(N, moonDir), 0.0);
    float ndlRim = max(dot(N, duskRimDir), 0.0) * (1.0 - uStorm * 0.72);
    vec3 litConcrete = facadeBase * (0.28 + ndlMoon * vec3(0.55, 0.72, 1.0) * 1.15)
                     + facadeBase * ndlRim * vec3(0.95, 0.45, 0.28) * 0.42;

    // Glossy glass curtain-wall sky & distant-city reflections
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 reflDir = reflect(-viewDir, N);
    float fresnel = pow(1.0 - max(dot(viewDir, N), 0.0), 2.8);

    float skyH = clamp(reflDir.y * 0.8 + 0.32, 0.0, 1.0);
    vec3 reflHorizon = mix(vec3(0.28, 0.11, 0.08), vec3(0.05, 0.07, 0.11), uStorm * 0.85 + uDrizzle * 0.35);
    vec3 reflTop = mix(vec3(0.015, 0.032, 0.068), vec3(0.008, 0.015, 0.028), uStorm * 0.8);
    vec3 skyRefl = mix(reflHorizon, reflTop, smoothstep(0.0, 0.65, skyH));
    skyRefl += vec3(0.48, 0.68, 0.96) * uLightning * 0.85;

    // Subtle animated office switching & distant city twinkle reflection
    vec2 cellId = floor(tiledUv * vec2(12.0, 28.0));
    float cRnd = hash(cellId + floor(vSeed * 43.0));
    float switchOff = step(0.94, cRnd) * step(0.68, sin(uTime * 0.75 + cRnd * 58.0));
    float cityTwinkle = step(0.86, hash(floor(vec2(reflDir.x * 16.0, reflDir.y * 28.0)) + floor(vSeed * 19.0)));
    skyRefl += vec3(0.45, 0.72, 1.0) * cityTwinkle * 0.08;

    // Most interior windows stay crisp below bloom threshold; peak accents gently bloom (> 0.9)
    float winScale = (0.72 + fract(cRnd * 17.0) * 0.62) * (1.0 - switchOff * 0.75) * isSide;
    vec3 col = mix(litConcrete, litConcrete * 0.35 + skyRefl * (0.45 + fresnel * 0.85), isGlass * (0.36 + fresnel * 0.45));
    col += winEmissive * winScale;

    // Roofline brutalist edge & HDR neon architectural trims (selective bloom > 1.0)
    float topCap = step(0.65, N.y);
    col = mix(col, facadeBase * (0.25 + vec3(0.18, 0.28, 0.48) * 0.35), topCap);

    float cornerEdge = (1.0 - smoothstep(0.0, 0.022, vUv.x)) + smoothstep(0.978, 1.0, vUv.x);
    float finLight = clamp(cornerEdge, 0.0, 1.0) * isSide * step(0.66, vSeed);
    float topStrip = step(0.985, vUv.y) * isSide * step(0.50, vSeed);
    vec3 accentCol = fract(vSeed * 3.7) > 0.48 ? vec3(1.55, 0.54, 0.32) : vec3(0.38, 1.28, 1.75);
    col += accentCol * (topStrip * 1.15 + finLight * 0.58);

    // Exact exponential atmospheric depth fog matching THREE.FogExp2('#071018', 0.015)
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`

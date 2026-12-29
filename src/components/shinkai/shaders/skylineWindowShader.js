export const skylineWindowVertexShader = /* glsl */ `
  attribute vec3 aTowerColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying vec3 vTowerColor;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    vTowerColor = aTowerColor;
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

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying vec3 vTowerColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float isSide = 1.0 - step(0.65, abs(vWorldNormal.y));
    float cols = floor(mix(8.0, 18.0, fract(vSeed * 13.7)));
    float rows = floor(mix(20.0, 46.0, fract(vSeed * 27.3)));

    vec2 gridUv = vec2(vUv.x * cols, vUv.y * rows);
    vec2 cell = floor(gridUv);
    vec2 cellUv = fract(gridUv);

    // Architectural concrete spandrel bands & mechanical dark louver floors
    float isMechFloor = (1.0 - step(0.08, abs(fract(vUv.y * 3.0) - 0.5))) * step(0.32, vSeed);
    float paneX = smoothstep(0.10, 0.17, cellUv.x) * smoothstep(0.90, 0.83, cellUv.x);
    float paneY = smoothstep(0.14, 0.22, cellUv.y) * smoothstep(0.88, 0.80, cellUv.y);
    float winMask = paneX * paneY * isSide * (1.0 - isMechFloor);

    // Fast analytic concrete facade grain & subtle rain streaks
    float facadeGrain = 0.5 + 0.5 * sin(vUv.x * 95.0 + vSeed * 17.0) * cos(vUv.y * 140.0 + vSeed * 9.0);
    float rainStreak = 0.5 + 0.5 * sin(vUv.x * 130.0 + vSeed * 13.0);
    vec3 concrete = vTowerColor * (0.8 + facadeGrain * 0.22 - rainStreak * 0.09);

    // Shinkai dusk sky reflection across glass curtain walls
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 reflDir = reflect(-viewDir, normalize(vWorldNormal + vec3(0.0, 0.02 * sin(cell.x * 3.1 + cell.y * 1.7), 0.0)));
    float fresnel = pow(1.0 - max(dot(viewDir, normalize(vWorldNormal)), 0.0), 2.4);

    float paneTilt = (hash(cell + floor(vSeed * 53.0)) - 0.5) * 0.26;
    float skyH = clamp(reflDir.y * 0.8 + 0.35 + paneTilt, 0.0, 1.0);
    vec3 reflHorizon = mix(vec3(1.0, 0.55, 0.38), vec3(0.36, 0.30, 0.42), uStorm * 0.85 + uDrizzle * 0.35);
    vec3 reflMid = mix(vec3(0.28, 0.34, 0.54), vec3(0.15, 0.20, 0.31), uStorm * 0.8);
    vec3 reflTop = mix(vec3(0.10, 0.16, 0.30), vec3(0.06, 0.09, 0.16), uStorm * 0.8);
    vec3 skyRefl = mix(reflHorizon, reflMid, smoothstep(0.0, 0.42, skyH));
    skyRefl = mix(skyRefl, reflTop, smoothstep(0.32, 0.92, skyH));

    // Opposite-city warm twinkle reflected on dark windows
    float cityRefl = step(0.84, hash(floor(vec2(reflDir.x * 16.0, reflDir.y * 28.0)) + floor(vSeed * 21.0))) * (0.28 + 0.22 * sin(uTime * 1.2 + vSeed * 20.0));
    skyRefl += mix(vec3(1.0, 0.78, 0.46), vec3(0.42, 0.84, 1.0), fract(vSeed * 11.3)) * cityRefl * 0.55;
    skyRefl += vec3(0.7, 0.86, 1.0) * uLightning * 0.8;

    // Lit interior rooms with ceiling strip gradient, blinds & subtle desk silhouette
    float rnd = hash(cell + floor(vSeed * 100.0));
    float cluster = step(-0.15, sin(cell.x * 0.6 + vSeed * 18.0) * cos(cell.y * 0.45 + vSeed * 9.0));
    float litProb = 0.22 + cluster * 0.16 + uStorm * 0.08;
    float lit = step(1.0 - litProb, rnd) * winMask;

    // Soft alive flicker / lights switching on a tiny fraction of rooms
    float switchPulse = step(0.96, rnd) * step(0.72, sin(uTime * 0.85 + rnd * 64.0));
    lit *= (1.0 - switchPulse * 0.6);

    float roomCeiling = smoothstep(0.22, 0.82, cellUv.y);
    float blinds = mix(1.0, 0.65 + 0.35 * step(0.45, fract(cellUv.y * 7.0)), step(0.72, fract(rnd * 23.0)));
    float interiorDepth = (0.45 + 0.75 * roomCeiling) * blinds;
    float deskShade = mix(0.68, 1.0, step(0.32, cellUv.y) + step(0.22, abs(cellUv.x - 0.5)));

    vec3 tungsten = vec3(1.0, 0.80, 0.48);
    vec3 warmAmber = vec3(1.0, 0.61, 0.36);
    vec3 coolOffice = vec3(0.58, 0.86, 1.0);
    vec3 coralAccent = vec3(1.0, 0.49, 0.37);

    float tint = fract(rnd * 71.3);
    vec3 winColor = tint < 0.48 ? tungsten : (tint < 0.76 ? warmAmber : (tint < 0.94 ? coolOffice : coralAccent));
    float brightness = (0.68 + fract(rnd * 19.0) * 0.68) * interiorDepth * deskShade;

    // Blend concrete frame + reflective glass panes + lit interiors
    float glassStrength = (0.34 + fresnel * 0.46) * winMask;
    vec3 col = mix(concrete, concrete * 0.45 + skyRefl * (0.62 + fresnel * 0.55), glassStrength);
    col += winColor * lit * brightness;

    // Warm sunset bounce & rim along tower sides facing dusk sun
    float sunFace = max(dot(normalize(vWorldNormal), normalize(vec3(0.32, 0.22, -1.0))), 0.0) * isSide;
    col += vec3(0.95, 0.48, 0.34) * sunFace * 0.14 * (1.0 - uStorm * 0.7);

    // Subtle vertical corner architectural fin lights + razor-thin roofline cornice trim
    float cornerEdge = (1.0 - smoothstep(0.0, 0.025, vUv.x)) + smoothstep(0.975, 1.0, vUv.x);
    float finLight = clamp(cornerEdge, 0.0, 1.0) * isSide * step(0.68, vSeed) * 0.28;
    float topStrip = step(0.986, vUv.y) * isSide * step(0.52, vSeed);
    vec3 accentCol = fract(vSeed * 3.1) > 0.5 ? vec3(1.0, 0.52, 0.38) : vec3(0.42, 0.85, 1.0);
    col += accentCol * (topStrip * 0.85 + finLight);

    // Exponential atmospheric perspective fog matched to scene
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`

export const skyVertexShader = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

export const skyFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform float uDrizzle;
  uniform float uLightning;
  uniform vec3 uSunDir;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // 4-octave rotated FBM for rich sculpted cumulus/cirrus cloud layers
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sunDir = normalize(uSunDir);
    float h = clamp(dir.y, 0.0, 1.0);
    float weatherDim = clamp(uStorm * 0.85 + uDrizzle * 0.36, 0.0, 1.0);

    // Neo Delhi 2099 dusk-to-night atmosphere:
    // Deep indigo-purple zenith -> dusty twilight violet mid-sky -> dramatic burning orange horizon
    vec3 fogBase = mix(vec3(0.011, 0.014, 0.032), vec3(0.005, 0.008, 0.016), uStorm * 0.8);
    vec3 zenithDusk = vec3(0.014, 0.016, 0.068);
    vec3 upperPurple = vec3(0.058, 0.032, 0.125);
    vec3 midViolet = vec3(0.145, 0.058, 0.138);
    vec3 horizonOrange = vec3(0.56, 0.21, 0.075);
    vec3 horizonAmber = vec3(0.82, 0.38, 0.12);

    vec3 zenithStorm = vec3(0.006, 0.010, 0.028);
    vec3 midStorm = vec3(0.018, 0.022, 0.048);
    vec3 horizonStorm = vec3(0.046, 0.048, 0.075);

    vec3 zenith = mix(zenithDusk, zenithStorm, weatherDim);
    vec3 upper = mix(upperPurple, midStorm, weatherDim);
    vec3 mid = mix(midViolet, midStorm, weatherDim);
    vec3 horizon = mix(horizonOrange, horizonStorm, weatherDim);

    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.16, h));
    col = mix(col, upper, smoothstep(0.12, 0.42, h));
    col = mix(col, zenith, smoothstep(0.36, 0.84, h));

    // Rayleigh / Mie directional sunset scattering around the low horizon sun
    float sunDot = max(dot(dir, sunDir), 0.0);
    float mieBroad = pow(sunDot, 3.2) * (1.0 - weatherDim * 0.78);
    float mieCore = pow(sunDot, 14.0) * (1.0 - weatherDim * 0.88);
    float sunDisc = smoothstep(0.9972, 0.9993, sunDot) * (1.0 - weatherDim * 0.92);
    float horizMask = exp(-h * 5.2);

    col += mix(horizonOrange, horizonAmber, 0.65) * mieBroad * (0.48 + 0.42 * horizMask);
    col += vec3(0.98, 0.56, 0.24) * mieCore * 0.55;
    col += vec3(1.12, 0.78, 0.42) * sunDisc * 0.52;

    // Subtle distant megacity light-pollution dome glowing low across the horizon
    float cityAngle = 0.5 + 0.5 * sin(dir.x * 2.8 + 0.6);
    vec3 cityPollution = mix(vec3(0.32, 0.11, 0.16), vec3(0.12, 0.18, 0.30), cityAngle * 0.58);
    float pollutionBand = smoothstep(0.24, 0.0, h) * smoothstep(-0.08, 0.03, dir.y);
    col += cityPollution * pollutionBand * (0.52 - uStorm * 0.18);

    // Subtle crepuscular twilight shafts radiating behind the cloud bank
    float rayAngle = atan(dir.x - sunDir.x, dir.y - sunDir.y + 0.28);
    float shafts = pow(0.5 + 0.5 * sin(rayAngle * 13.0 + uTime * 0.028), 3.2) * pow(sunDot, 3.0);
    col += vec3(0.76, 0.36, 0.16) * shafts * 0.11 * (1.0 - weatherDim * 0.85);

    // Cool crescent moon & atmospheric scattering halo motivating the shadow key light
    vec3 moonDir = normalize(vec3(0.46, 0.38, -0.76));
    float moonDot = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9987, 0.9992, moonDot);
    float moonCut = smoothstep(0.9988, 0.9993, dot(dir, normalize(moonDir + vec3(-0.018, 0.009, 0.0))));
    float moonHalo = pow(max(moonDot, 0.0), 30.0) * 0.22;
    float moonVis = (1.0 - uStorm * 0.88) * (1.0 - uDrizzle * 0.48);
    col += (vec3(1.12, 1.24, 1.52) * max(moonDisc - moonCut, 0.0) + vec3(0.34, 0.38, 0.72) * moonHalo) * moonVis;

    // Fine emerging twilight stars in the deep purple zenith
    float starVis = smoothstep(0.22, 0.72, h) * (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.6);
    if (starVis > 0.01) {
      vec2 sProj = (dir.xz / max(dir.y, 0.12)) * 108.0;
      vec2 starGrid = floor(sProj);
      float rnd = hash(starGrid);
      if (rnd > 0.985) {
        vec2 local = fract(sProj) - 0.5;
        float dist = length(local);
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.1 + rnd * 94.0);
        float star = smoothstep(0.2, 0.02, dist) * twinkle;
        vec3 starCol = mix(vec3(0.62, 0.72, 1.0), vec3(1.0, 0.82, 0.58), fract(rnd * 37.0));
        col += starCol * star * starVis * 0.72;
      }
    }

    // Multi-layered procedural volumetric-style clouds (3 altitude decks)
    if (dir.y > 0.012) {
      float windSpeed = 0.011 + uStorm * 0.028 + uDrizzle * 0.011;
      float horizonFade = smoothstep(0.012, 0.13, dir.y) * smoothstep(0.98, 0.24, dir.y);

      // Layer 1: High wispy violet/magenta cirrus streaks
      vec2 uvHigh = dir.xz / (dir.y + 0.28) * 1.18 + vec2(uTime * windSpeed * 0.42, uTime * 0.002);
      float cHigh = fbm(vec2(uvHigh.x * 1.9, uvHigh.y * 0.68));
      float dHigh = smoothstep(0.48 - uStorm * 0.1, 0.80, cHigh) * smoothstep(0.10, 0.46, dir.y) * 0.46;
      vec3 highCol = mix(vec3(0.16, 0.09, 0.26), vec3(0.58, 0.28, 0.22), pow(sunDot, 1.8) * (1.0 - weatherDim * 0.7));
      col = mix(col, highCol, dHigh * (1.0 - uStorm * 0.5));

      // Layer 2: Mid sculpted cumulus deck with directional sun-side self-shadowing (volumetric illusion)
      vec2 uvMid = dir.xz / (dir.y + 0.16) * 0.68 + vec2(uTime * windSpeed, uTime * 0.0035);
      float cMid = fbm(uvMid);
      float cMidSun = fbm(uvMid + sunDir.xz * 0.11); // sample offset toward sunset for lit underside edge
      float midCover = 0.42 - uStorm * 0.18 - uDrizzle * 0.08;
      float dMid = smoothstep(midCover, 0.76, cMid) * horizonFade;
      float litEdge = clamp((cMid - cMidSun) * 2.8 + 0.42, 0.0, 1.0);

      vec3 cloudShadow = mix(vec3(0.032, 0.028, 0.072), vec3(0.012, 0.015, 0.030), uStorm);
      vec3 cloudLit = mix(vec3(0.76, 0.34, 0.16), vec3(0.16, 0.16, 0.26), weatherDim);
      vec3 cloudRim = vec3(0.95, 0.56, 0.24) * pow(sunDot, 2.6) * (1.0 - cMid * 0.38) * (1.0 - weatherDim * 0.78);
      vec3 moonBounce = vec3(0.24, 0.30, 0.58) * pow(max(moonDot, 0.0), 3.4) * moonVis;

      vec3 midCol = mix(cloudShadow, cloudLit, litEdge * (0.42 + 0.58 * pow(sunDot, 1.35) + smoothstep(0.32, 0.04, h) * 0.55));
      midCol += cloudRim * 0.55 + moonBounce * 0.65;
      midCol += vec3(0.45, 0.58, 0.94) * uLightning * (0.35 + 0.65 * (1.0 - cMidSun));
      col = mix(col, midCol, dMid * (0.86 + uStorm * 0.1));

      // Layer 3: Low moody rain-mist under-deck tinted by Neo Delhi city light pollution
      vec2 uvLow = dir.xz / (dir.y + 0.10) * 0.48 + vec2(uTime * windSpeed * 1.45, -uTime * 0.002);
      float cLow = noise(uvLow * 1.4) * 0.6 + noise(uvLow * 3.1) * 0.4;
      float lowMask = smoothstep(0.26, 0.02, dir.y) * smoothstep(0.01, 0.06, dir.y);
      float dLow = smoothstep(0.48 - uStorm * 0.16, 0.84, cLow) * lowMask;
      vec3 lowCol = mix(vec3(0.16, 0.08, 0.14), vec3(0.06, 0.08, 0.13), uStorm * 0.75)
                  + vec3(0.38, 0.18, 0.10) * mieBroad * 0.5;
      col = mix(col, lowCol, dLow * (0.45 + uStorm * 0.25 + uDrizzle * 0.18));
    }

    // Sweeping distant shooting star arc (subtle twilight magic)
    float cometCycle = fract(uTime * 0.068);
    if (cometCycle < 0.22 && uStorm < 0.5) {
      float p = cometCycle / 0.22;
      vec2 head = mix(vec2(-0.54, 0.56), vec2(0.44, 0.25), p);
      vec2 trailDir = normalize(head - vec2(-0.54, 0.56));
      vec2 rel = vec2(dir.x, dir.y) - head;
      float proj = dot(rel, trailDir);
      float perp = length(rel - trailDir * proj);
      float tailMask = smoothstep(-0.24, 0.0, proj) * step(proj, 0.008);
      float width = mix(0.001, 0.007, smoothstep(-0.24, 0.0, proj));
      float glow = smoothstep(width, 0.0, perp) * tailMask * sin(p * 3.14159);
      col += mix(vec3(0.45, 0.72, 1.0), vec3(1.25, 0.96, 0.68), smoothstep(-0.18, 0.0, proj)) * glow * 1.15;
    }

    // Seamless ground-hugging indigo haze transition into Exponential Fog
    float horizonBlend = smoothstep(0.055, -0.04, dir.y);
    col = mix(col, fogBase, horizonBlend * 0.88);
    float below = smoothstep(0.005, -0.22, dir.y);
    col = mix(col, fogBase, below);

    col += vec3(0.38, 0.50, 0.88) * uLightning * 0.34;

    gl_FragColor = vec4(col, 1.0);
  }
`

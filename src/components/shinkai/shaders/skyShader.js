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

  // Smooth rotated FBM for base density & domain warping
  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + vec2(3.1, 7.4);
      a *= 0.49;
    }
    return v;
  }

  // Ridged-blend 5-octave FBM with domain warping for jagged, irregular Blade Runner cloud silhouettes
  float cloudShape(vec2 p, float warpStrength) {
    vec2 q = vec2(
      fbm4(p * 0.65 + vec2(0.0, 0.0)),
      fbm4(p * 0.65 + vec2(5.2, 1.3))
    );
    vec2 wp = p + (q - 0.5) * warpStrength;
    float base = fbm4(wp);
    // Slight ridge detail breaks up soft blobby circles into natural windswept banks
    float ridge = 1.0 - abs(noise(wp * 2.15 + q * 0.8) * 2.0 - 1.0);
    float fine = noise(wp * 4.4 - vec2(q.y, q.x) * 1.2);
    return clamp(base * 0.72 + ridge * 0.19 + fine * 0.09, 0.0, 1.0);
  }

  // Fast 4-step directional optical-depth integration (Beer-Lambert transmittance approximation)
  float sampleSunOpticalDepth(vec2 uv, vec2 sunStep, float cover, float warp) {
    float optical = 0.0;
    float w = 1.0;
    for (int i = 1; i <= 4; i++) {
      float fi = float(i);
      float s = fbm4(uv + sunStep * fi * (0.65 + fi * 0.22));
      optical += smoothstep(cover, 0.88, s) * w;
      w *= 0.74;
    }
    return optical * (0.62 + warp * 0.08);
  }

  // Henyey-Greenstein phase function for realistic forward Mie silver-lining scattering
  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.05);
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sunDir = normalize(uSunDir);
    float h = clamp(dir.y, 0.0, 1.0);
    float weatherDim = clamp(uStorm * 0.84 + uDrizzle * 0.34, 0.0, 1.0);

    // -------------------------------------------------------------------------
    // 1. Neo Delhi 2099 Dramatic Purple-Orange Sunset Atmosphere Base
    //    Deep midnight-indigo zenith -> rich brooding violet mid -> fiery burnt-orange sunset horizon
    // -------------------------------------------------------------------------
    vec3 fogBase = mix(vec3(0.016, 0.010, 0.036), vec3(0.005, 0.006, 0.014), uStorm * 0.82);
    vec3 zenithNavy = vec3(0.010, 0.009, 0.042);
    vec3 upperPurple = vec3(0.056, 0.018, 0.125);
    vec3 midMagenta = vec3(0.195, 0.038, 0.145);
    vec3 lowerRose = vec3(0.38, 0.088, 0.115);
    vec3 horizonOrange = vec3(0.76, 0.24, 0.068);
    vec3 horizonGold = vec3(1.02, 0.44, 0.12);

    vec3 zenithStorm = vec3(0.005, 0.006, 0.022);
    vec3 midStorm = vec3(0.026, 0.012, 0.048);
    vec3 horizonStorm = vec3(0.065, 0.030, 0.075);

    vec3 zenith = mix(zenithNavy, zenithStorm, weatherDim);
    vec3 upper = mix(upperPurple, midStorm, weatherDim);
    vec3 mid = mix(midMagenta, midStorm, weatherDim);
    vec3 lower = mix(lowerRose, horizonStorm, weatherDim);
    vec3 horizon = mix(horizonOrange, horizonStorm, weatherDim);

    vec3 col = mix(horizon, lower, smoothstep(0.0, 0.12, h));
    col = mix(col, mid, smoothstep(0.09, 0.27, h));
    col = mix(col, upper, smoothstep(0.24, 0.54, h));
    col = mix(col, zenith, smoothstep(0.48, 0.88, h));

    // Physical Rayleigh + Henyey-Greenstein Mie forward atmospheric scattering
    float sunDot = max(dot(dir, sunDir), 0.0);
    float miePhase = hgPhase(dot(dir, sunDir), 0.64);
    float horizonBelt = exp(-h * 6.0);
    float sunsetSpread = pow(sunDot, 2.2) * (1.0 - weatherDim * 0.82);

    col += mix(horizonOrange, horizonGold, 0.58) * sunsetSpread * (0.42 + 0.62 * horizonBelt);
    col += vec3(1.05, 0.46, 0.16) * clamp(miePhase * 0.42, 0.0, 0.72) * (1.0 - weatherDim * 0.86) * (0.36 + 0.64 * horizonBelt);

    // Concentrated fiery sunset glow behind central towers
    float sunDisc = smoothstep(0.9960, 0.9992, sunDot) * (1.0 - weatherDim * 0.92);
    col += vec3(1.18, 0.62, 0.24) * sunDisc * 0.62;

    // Controlled neon city light-pollution dome beneath the cloud deck (rich accents, never milky)
    float leftMask = smoothstep(0.16, -0.62, dir.x);
    float rightMask = smoothstep(-0.08, 0.65, dir.x);
    float lpWaveA = 0.5 + 0.5 * sin(dir.x * 4.2 + 0.65);
    float lpWaveB = 0.5 + 0.5 * cos(dir.x * 7.8 - 0.9);
    vec3 lpMagenta = vec3(0.44, 0.06, 0.34);
    vec3 lpViolet = vec3(0.22, 0.06, 0.42);
    vec3 lpCyan = vec3(0.03, 0.24, 0.42);
    vec3 lpOrange = vec3(0.42, 0.14, 0.05);
    vec3 cityPollution = mix(lpViolet, lpOrange, (1.0 - leftMask * 0.72 - rightMask * 0.55) * 0.85);
    cityPollution = mix(cityPollution, lpMagenta, leftMask * (0.50 + 0.30 * lpWaveA));
    cityPollution = mix(cityPollution, lpCyan, rightMask * (0.32 + 0.26 * lpWaveB));
    float lpBand = smoothstep(0.28, 0.0, h) * smoothstep(-0.08, 0.02, dir.y);
    col += cityPollution * lpBand * (0.48 - uStorm * 0.18);

    // Subtle distant glowing billboard/searchlight haze plumes rising behind skyline silhouettes
    float pL = (dir.x + 0.48) * 7.2;
    float pR = (dir.x - 0.38) * 6.5;
    float pB = (dir.x + 0.22) * 9.0;
    float adPlumeL = exp(-(pL * pL)) * smoothstep(0.20, 0.01, h);
    float adPlumeR = exp(-(pR * pR)) * smoothstep(0.22, 0.01, h);
    float adPlumeB = exp(-(pB * pB)) * smoothstep(0.18, 0.01, h);
    col += vec3(0.68, 0.08, 0.48) * adPlumeL * (0.20 + 0.04 * sin(uTime * 1.1)) * (1.0 - uStorm * 0.35);
    col += vec3(0.38, 0.10, 0.68) * adPlumeR * (0.22 + 0.04 * cos(uTime * 0.9)) * (1.0 - uStorm * 0.35);
    col += vec3(0.05, 0.32, 0.66) * adPlumeB * 0.16 * (1.0 - uStorm * 0.35);

    // Cool crescent moon & subtle atmospheric scattering halo
    vec3 moonDir = normalize(vec3(0.46, 0.40, -0.76));
    float moonDot = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9987, 0.9992, moonDot);
    float moonCut = smoothstep(0.9988, 0.9993, dot(dir, normalize(moonDir + vec3(-0.018, 0.009, 0.0))));
    float moonHalo = pow(max(moonDot, 0.0001), 28.0) * 0.18;
    float moonVis = (1.0 - uStorm * 0.88) * (1.0 - uDrizzle * 0.45);
    col += (vec3(1.10, 1.18, 1.48) * max(moonDisc - moonCut, 0.0) + vec3(0.28, 0.18, 0.56) * moonHalo) * moonVis;

    // Fine emerging twilight stars in the deep indigo upper sky
    float starVis = smoothstep(0.32, 0.80, h) * (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.58);
    if (starVis > 0.01) {
      vec2 sProj = (dir.xz / max(dir.y, 0.14)) * 112.0;
      vec2 starGrid = floor(sProj);
      float rnd = hash(starGrid);
      if (rnd > 0.985) {
        vec2 local = fract(sProj) - 0.5;
        float dist = length(local);
        float twinkle = 0.55 + 0.45 * sin(uTime * 1.9 + rnd * 94.0);
        float star = smoothstep(0.20, 0.02, dist) * twinkle;
        vec3 starCol = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.76, 0.92), fract(rnd * 37.0));
        col += starCol * star * starVis * 0.55;
      }
    }

    // -------------------------------------------------------------------------
    // 2. Dramatic Brooding Storm Clouds lit Fiery Orange from Below
    // -------------------------------------------------------------------------
    if (dir.y > 0.008) {
      float drift = 0.0085 + uStorm * 0.024 + uDrizzle * 0.009;
      float horizonFade = smoothstep(0.008, 0.105, dir.y) * smoothstep(0.99, 0.24, dir.y);
      float sd = max(sunDot, 0.0001);

      // Deck A (High): deep violet-indigo cirrus ribbons catching fiery sunset coral
      vec2 uvHigh = dir.xz / (dir.y + 0.30) * 1.25 + vec2(uTime * drift * 0.38, uTime * 0.0018);
      vec2 stretchedHigh = vec2(uvHigh.x * 1.85, uvHigh.y * 0.64);
      float cHigh = cloudShape(stretchedHigh, 1.35);
      float dHigh = smoothstep(0.42 - uStorm * 0.08, 0.78, cHigh) * smoothstep(0.07, 0.42, dir.y) * 0.68;
      vec3 highShadow = vec3(0.026, 0.012, 0.072);
      vec3 highLit = mix(vec3(0.46, 0.09, 0.24), vec3(1.05, 0.38, 0.12), sd * sd * (1.0 - weatherDim * 0.72));
      col = mix(col, mix(highShadow, highLit, smoothstep(0.28, 0.80, cHigh) * (0.50 + 0.50 * pow(sd, 1.4))), dHigh * (1.0 - uStorm * 0.48));

      // Deck B (Hero Mid-Altitude): dark stormy purple-indigo anvil clouds with blazing crimson-orange undersides
      vec2 uvMid = dir.xz / (dir.y + 0.145) * 1.12 + vec2(uTime * drift, uTime * 0.0032);
      float coverMid = 0.42 - uStorm * 0.16 - uDrizzle * 0.07;
      float cMid = cloudShape(uvMid, 1.85);
      float dMid = smoothstep(coverMid, 0.68, cMid) * horizonFade;

      vec2 sunStep = normalize(sunDir.xz + vec2(0.0001)) * 0.075;
      float optDepth = sampleSunOpticalDepth(uvMid, sunStep, coverMid, 1.0);
      float transmittance = exp(-optDepth * 1.55);
      float powder = 1.0 - exp(-dMid * 2.8);
      float directLit = clamp(transmittance * (0.38 + 0.96 * powder), 0.0, 1.0);

      // Crepuscular fiery orange sunset shafts bursting through cloud gaps
      float gapMask = (1.0 - dMid) * pow(sd, 2.4) * smoothstep(0.02, 0.16, dir.y) * smoothstep(0.58, 0.10, dir.y);
      float rayAng = atan(dir.x - sunDir.x, dir.y - sunDir.y + 0.30);
      float shafts = pow(max(0.0001, 0.5 + 0.5 * sin(rayAng * 15.0 + uTime * 0.024)), 3.4) * gapMask;
      col += mix(vec3(0.84, 0.14, 0.28), vec3(1.18, 0.46, 0.12), 0.68) * shafts * 0.32 * (1.0 - weatherDim * 0.85);

      // Deep dark-violet belly -> rich magenta-crimson mid -> blazing sunset orange rim
      vec3 cloudBelly = mix(vec3(0.014, 0.009, 0.044), vec3(0.007, 0.008, 0.022), uStorm);
      vec3 cloudMidTint = mix(vec3(0.30, 0.048, 0.175), vec3(0.055, 0.038, 0.090), weatherDim);
      vec3 cloudSunRim = mix(vec3(1.22, 0.38, 0.09), vec3(0.22, 0.14, 0.26), weatherDim);

      float sunInfluence = pow(sd, 1.35) * 0.78 + smoothstep(0.34, 0.03, h) * 0.62;
      vec3 midColor = mix(cloudBelly, cloudMidTint, smoothstep(0.14, 0.54, directLit) * (0.45 + 0.55 * (1.0 - h)));
      midColor = mix(midColor, cloudSunRim, smoothstep(0.40, 0.86, directLit) * clamp(sunInfluence, 0.0, 1.0));

      float silverRim = smoothstep(0.02, 0.24, dMid) * smoothstep(0.84, 0.18, dMid) * pow(sd, 2.8) * (1.0 - weatherDim * 0.82);
      midColor += vec3(1.28, 0.50, 0.14) * silverRim * 0.90;

      midColor += vec3(0.18, 0.22, 0.58) * pow(max(moonDot, 0.0001), 3.0) * moonVis * (0.35 + 0.65 * transmittance) * 0.42;
      midColor += cityPollution * smoothstep(0.34, 0.02, h) * (0.36 - uStorm * 0.12);
      midColor += vec3(0.48, 0.52, 1.05) * uLightning * (0.3 + 0.7 * (1.0 - dMid * 0.5));

      col = mix(col, midColor, dMid * (0.93 + uStorm * 0.06));

      // Deck C (Low Distant Haze Bank): warm orange-magenta smog tucked right behind towers
      vec2 uvLow = dir.xz / (dir.y + 0.085) * 0.44 + vec2(uTime * drift * 1.55, -uTime * 0.002);
      float cLow = fbm4(uvLow * 1.35);
      float lowBand = smoothstep(0.24, 0.015, dir.y) * smoothstep(0.005, 0.055, dir.y);
      float dLow = smoothstep(0.44 - uStorm * 0.16, 0.82, cLow) * lowBand;
      vec3 lowCol = mix(vec3(0.22, 0.068, 0.165), vec3(0.05, 0.045, 0.095), uStorm * 0.78)
                  + vec3(0.58, 0.22, 0.08) * sunsetSpread * 0.48
                  + cityPollution * 0.18;
      col = mix(col, lowCol, dLow * (0.46 + uStorm * 0.20 + uDrizzle * 0.14));
    }

    // Subtle sweeping shooting star arc in clearer twilight zenith
    float cometCycle = fract(uTime * 0.064);
    if (cometCycle < 0.20 && uStorm < 0.5) {
      float p = cometCycle / 0.20;
      vec2 head = mix(vec2(-0.52, 0.58), vec2(0.42, 0.28), p);
      vec2 trailDir = normalize(head - vec2(-0.52, 0.58));
      vec2 rel = vec2(dir.x, dir.y) - head;
      float proj = dot(rel, trailDir);
      float perp = length(rel - trailDir * proj);
      float tailMask = smoothstep(-0.22, 0.0, proj) * step(proj, 0.008);
      float width = mix(0.001, 0.0065, smoothstep(-0.22, 0.0, proj));
      float glow = smoothstep(width, 0.0, perp) * tailMask * sin(p * 3.14159);
      col += mix(vec3(0.28, 0.90, 1.25), vec3(1.25, 0.60, 0.92), smoothstep(-0.16, 0.0, proj)) * glow * 1.05;
    }

    // Seamless blend into vibrant violet-indigo atmospheric fog right below the horizon line
    float horizonBlend = smoothstep(0.052, -0.045, dir.y);
    col = mix(col, fogBase, horizonBlend * 0.86);
    float below = smoothstep(0.005, -0.22, dir.y);
    col = mix(col, fogBase, below);

    col += vec3(0.48, 0.52, 1.05) * uLightning * 0.34;

    gl_FragColor = vec4(col, 1.0);
  }
`

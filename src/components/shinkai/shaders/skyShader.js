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
    // 1. Blade Runner 2049 Dusk Atmosphere Base
    //    Deep navy & purple upper sky -> muted magenta middle atmosphere -> warm orange sunset horizon
    // -------------------------------------------------------------------------
    vec3 fogBase = mix(vec3(0.012, 0.011, 0.032), vec3(0.005, 0.007, 0.015), uStorm * 0.8);
    vec3 zenithNavy = vec3(0.009, 0.013, 0.048);
    vec3 upperPurple = vec3(0.048, 0.022, 0.112);
    vec3 midMagenta = vec3(0.205, 0.062, 0.155);
    vec3 lowerRose = vec3(0.38, 0.115, 0.135);
    vec3 horizonOrange = vec3(0.72, 0.27, 0.082);
    vec3 horizonGold = vec3(0.96, 0.48, 0.16);

    vec3 zenithStorm = vec3(0.005, 0.009, 0.024);
    vec3 midStorm = vec3(0.022, 0.016, 0.044);
    vec3 horizonStorm = vec3(0.058, 0.042, 0.068);

    vec3 zenith = mix(zenithNavy, zenithStorm, weatherDim);
    vec3 upper = mix(upperPurple, midStorm, weatherDim);
    vec3 mid = mix(midMagenta, midStorm, weatherDim);
    vec3 lower = mix(lowerRose, horizonStorm, weatherDim);
    vec3 horizon = mix(horizonOrange, horizonStorm, weatherDim);

    vec3 col = mix(horizon, lower, smoothstep(0.0, 0.12, h));
    col = mix(col, mid, smoothstep(0.09, 0.29, h));
    col = mix(col, upper, smoothstep(0.26, 0.56, h));
    col = mix(col, zenith, smoothstep(0.50, 0.88, h));

    // Physical Rayleigh + Henyey-Greenstein Mie forward atmospheric scattering
    float sunDot = max(dot(dir, sunDir), 0.0);
    float miePhase = hgPhase(dot(dir, sunDir), 0.62);
    float horizonBelt = exp(-h * 5.8);
    float sunsetSpread = pow(sunDot, 2.2) * (1.0 - weatherDim * 0.82);

    col += mix(horizonOrange, horizonGold, 0.62) * sunsetSpread * (0.36 + 0.54 * horizonBelt);
    col += vec3(1.0, 0.56, 0.24) * clamp(miePhase * 0.42, 0.0, 0.72) * (1.0 - weatherDim * 0.88) * (0.35 + 0.65 * horizonBelt);

    // Restrained warm solar glow disc sitting low in the smog haze
    float sunDisc = smoothstep(0.9968, 0.9993, sunDot) * (1.0 - weatherDim * 0.92);
    col += vec3(1.12, 0.72, 0.36) * sunDisc * 0.58;

    // Subtle distant city light-pollution dome beneath the cloud deck (warm amber + muted magenta + faint cyan pockets)
    float lpWaveA = 0.5 + 0.5 * sin(dir.x * 3.1 + 0.45);
    float lpWaveB = 0.5 + 0.5 * cos(dir.x * 6.4 - 1.2);
    vec3 lpWarm = vec3(0.42, 0.16, 0.10);
    vec3 lpMag = vec3(0.26, 0.08, 0.20);
    vec3 lpCool = vec3(0.08, 0.16, 0.28);
    vec3 cityPollution = mix(lpWarm, lpMag, lpWaveA * 0.65);
    cityPollution = mix(cityPollution, lpCool, lpWaveB * 0.22);
    float lpBand = smoothstep(0.25, 0.0, h) * smoothstep(-0.07, 0.025, dir.y);
    col += cityPollution * lpBand * (0.58 - uStorm * 0.22);

    // Cool crescent moon & subtle atmospheric scattering halo motivating the shadow key light
    vec3 moonDir = normalize(vec3(0.46, 0.39, -0.76));
    float moonDot = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9987, 0.9992, moonDot);
    float moonCut = smoothstep(0.9988, 0.9993, dot(dir, normalize(moonDir + vec3(-0.018, 0.009, 0.0))));
    float moonHalo = pow(max(moonDot, 0.0), 28.0) * 0.24;
    float moonVis = (1.0 - uStorm * 0.88) * (1.0 - uDrizzle * 0.45);
    col += (vec3(1.10, 1.18, 1.48) * max(moonDisc - moonCut, 0.0) + vec3(0.38, 0.28, 0.64) * moonHalo) * moonVis;

    // Fine emerging twilight stars in the deep navy-purple upper sky
    float starVis = smoothstep(0.28, 0.78, h) * (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.58);
    if (starVis > 0.01) {
      vec2 sProj = (dir.xz / max(dir.y, 0.14)) * 112.0;
      vec2 starGrid = floor(sProj);
      float rnd = hash(starGrid);
      if (rnd > 0.985) {
        vec2 local = fract(sProj) - 0.5;
        float dist = length(local);
        float twinkle = 0.55 + 0.45 * sin(uTime * 1.9 + rnd * 94.0);
        float star = smoothstep(0.20, 0.02, dist) * twinkle;
        vec3 starCol = mix(vec3(0.68, 0.68, 1.0), vec3(1.0, 0.82, 0.60), fract(rnd * 37.0));
        col += starCol * star * starVis * 0.68;
      }
    }

    // -------------------------------------------------------------------------
    // 2. Dramatic Multi-Layered Volumetric-Style Clouds (3 Independent Parallax Decks)
    // -------------------------------------------------------------------------
    if (dir.y > 0.008) {
      float drift = 0.0085 + uStorm * 0.024 + uDrizzle * 0.009;
      float horizonFade = smoothstep(0.008, 0.115, dir.y) * smoothstep(0.99, 0.24, dir.y);

      // Deck A (High): windswept wispy deep-violet & muted-magenta cirrus ribbons
      vec2 uvHigh = dir.xz / (dir.y + 0.30) * 1.25 + vec2(uTime * drift * 0.38, uTime * 0.0018);
      vec2 stretchedHigh = vec2(uvHigh.x * 1.85, uvHigh.y * 0.64);
      float cHigh = cloudShape(stretchedHigh, 1.25);
      float dHigh = smoothstep(0.46 - uStorm * 0.08, 0.82, cHigh) * smoothstep(0.08, 0.44, dir.y) * 0.54;
      vec3 highShadow = vec3(0.075, 0.036, 0.145);
      vec3 highLit = mix(vec3(0.46, 0.16, 0.30), vec3(0.82, 0.38, 0.24), pow(sunDot, 2.2) * (1.0 - weatherDim * 0.72));
      col = mix(col, mix(highShadow, highLit, smoothstep(0.3, 0.85, cHigh) * (0.55 + 0.45 * pow(sunDot, 1.5))), dHigh * (1.0 - uStorm * 0.48));

      // Deck B (Hero Mid-Altitude): brooding Blade Runner anvil stratocumulus with 4-step Beer-Lambert shadowing
      vec2 uvMid = dir.xz / (dir.y + 0.155) * 0.72 + vec2(uTime * drift, uTime * 0.0032);
      float coverMid = 0.41 - uStorm * 0.16 - uDrizzle * 0.07;
      float cMid = cloudShape(uvMid, 1.55);
      float dMid = smoothstep(coverMid, 0.78, cMid) * horizonFade;

      // Directional sunlight step in projected cloud-plane space
      vec2 sunStep = normalize(sunDir.xz + vec2(0.0001)) * 0.075;
      float optDepth = sampleSunOpticalDepth(uvMid, sunStep, coverMid, 1.0);
      float transmittance = exp(-optDepth * 1.28);
      // Powder scattering effect brightens thin edges while preserving brooding dark interiors
      float powder = 1.0 - exp(-dMid * 2.2);
      float directLit = clamp(transmittance * (0.45 + 0.85 * powder), 0.0, 1.0);

      // Cloud-gap crepuscular sunset rays aligned dynamically with actual openings in Deck B
      float gapMask = (1.0 - dMid) * pow(sunDot, 2.8) * smoothstep(0.02, 0.16, dir.y) * smoothstep(0.58, 0.10, dir.y);
      float rayAng = atan(dir.x - sunDir.x, dir.y - sunDir.y + 0.30);
      float shafts = pow(0.5 + 0.5 * sin(rayAng * 15.0 + uTime * 0.024), 3.4) * gapMask;
      col += mix(vec3(0.72, 0.24, 0.32), vec3(1.0, 0.54, 0.20), 0.68) * shafts * 0.21 * (1.0 - weatherDim * 0.85);

      // Volumetric 3-stop cloud shading: deep navy-purple belly -> muted magenta mid -> burning orange rim
      vec3 cloudBelly = mix(vec3(0.024, 0.020, 0.062), vec3(0.010, 0.012, 0.026), uStorm);
      vec3 cloudMidTint = mix(vec3(0.28, 0.095, 0.22), vec3(0.065, 0.055, 0.10), weatherDim);
      vec3 cloudSunRim = mix(vec3(0.95, 0.44, 0.16), vec3(0.22, 0.16, 0.26), weatherDim);

      float sunInfluence = pow(sunDot, 1.3) * 0.65 + smoothstep(0.34, 0.03, h) * 0.55;
      vec3 midColor = mix(cloudBelly, cloudMidTint, smoothstep(0.08, 0.55, directLit) * (0.45 + 0.55 * (1.0 - h)));
      midColor = mix(midColor, cloudSunRim, smoothstep(0.46, 0.96, directLit) * clamp(sunInfluence, 0.0, 1.0));

      // Silver-lining forward scatter right along sunlit thin cloud rims
      float silverRim = smoothstep(0.02, 0.28, dMid) * smoothstep(0.88, 0.22, dMid) * pow(sunDot, 3.2) * (1.0 - weatherDim * 0.82);
      midColor += vec3(1.08, 0.62, 0.26) * silverRim * 0.62;

      // Subtle cool moonlight edge bounce on the opposite upper cloud flanks
      midColor += vec3(0.24, 0.26, 0.58) * pow(max(moonDot, 0.0), 3.2) * moonVis * (0.35 + 0.65 * transmittance) * 0.55;

      // Distant city-light underlighting on low-hanging clouds
      midColor += cityPollution * smoothstep(0.32, 0.02, h) * (0.42 - uStorm * 0.15);

      // Storm lightning sheet flash illuminating cloud interiors from within
      midColor += vec3(0.48, 0.54, 0.98) * uLightning * (0.3 + 0.7 * (1.0 - dMid * 0.5));

      col = mix(col, midColor, dMid * (0.90 + uStorm * 0.08));

      // Deck C (Low Distant Smog / Haze Bank): soft drifting orange-magenta dust & rain veil low on horizon
      vec2 uvLow = dir.xz / (dir.y + 0.085) * 0.44 + vec2(uTime * drift * 1.55, -uTime * 0.002);
      float cLow = fbm4(uvLow * 1.35);
      float lowBand = smoothstep(0.24, 0.015, dir.y) * smoothstep(0.005, 0.055, dir.y);
      float dLow = smoothstep(0.44 - uStorm * 0.16, 0.82, cLow) * lowBand;
      vec3 lowCol = mix(vec3(0.24, 0.095, 0.165), vec3(0.06, 0.065, 0.11), uStorm * 0.78)
                  + vec3(0.56, 0.24, 0.10) * sunsetSpread * 0.48;
      col = mix(col, lowCol, dLow * (0.48 + uStorm * 0.24 + uDrizzle * 0.18));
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
      col += mix(vec3(0.62, 0.58, 1.0), vec3(1.25, 0.92, 0.62), smoothstep(-0.16, 0.0, proj)) * glow * 1.05;
    }

    // Seamless blend into exponential atmospheric fog right below the horizon line
    float horizonBlend = smoothstep(0.048, -0.045, dir.y);
    col = mix(col, fogBase, horizonBlend * 0.88);
    float below = smoothstep(0.005, -0.22, dir.y);
    col = mix(col, fogBase, below);

    col += vec3(0.40, 0.46, 0.88) * uLightning * 0.34;

    gl_FragColor = vec4(col, 1.0);
  }
`

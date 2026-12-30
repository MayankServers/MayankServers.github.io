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

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.45;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // Deep midnight-slate cinematic sky blending smoothly into #071018 fog at the horizon
    vec3 fogBase = vec3(0.005, 0.011, 0.018);
    vec3 zenithDusk = vec3(0.009, 0.020, 0.052);
    vec3 midDusk = vec3(0.026, 0.048, 0.098);
    vec3 horizonDusk = vec3(0.24, 0.088, 0.056);
    vec3 horizonGold = vec3(0.46, 0.24, 0.11);

    vec3 zenithStorm = vec3(0.005, 0.010, 0.022);
    vec3 midStorm = vec3(0.014, 0.024, 0.042);
    vec3 horizonStorm = vec3(0.032, 0.042, 0.058);

    vec3 zenith = mix(zenithDusk, zenithStorm, uStorm * 0.88 + uDrizzle * 0.35);
    vec3 mid = mix(midDusk, midStorm, uStorm * 0.88 + uDrizzle * 0.38);
    vec3 horizon = mix(horizonDusk, horizonStorm, uStorm * 0.85 + uDrizzle * 0.45);

    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
    col = mix(col, zenith, smoothstep(0.18, 0.78, h));

    // Ground-hugging teal-charcoal exponential haze transition
    float hazeBand = smoothstep(0.085, -0.02, dir.y);
    col = mix(col, fogBase, hazeBand * 0.82);

    // Restrained Shinkai dusk afterglow kept under bloom threshold so sky stays crisp
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunGlow = pow(sunDot, 5.5) * (1.0 - uStorm * 0.8) * (1.0 - uDrizzle * 0.42);
    float sunCore = smoothstep(0.9965, 0.9992, sunDot) * (1.0 - uStorm * 0.95) * (1.0 - uDrizzle * 0.65);
    col += mix(horizonDusk, horizonGold, 0.62) * sunGlow * 0.72;
    col += vec3(0.85, 0.62, 0.38) * sunCore * 0.65;

    // Subtle crepuscular dusk rays
    float rayAngle = atan(dir.x - uSunDir.x, dir.y - uSunDir.y + 0.25);
    float rays = pow(0.5 + 0.5 * sin(rayAngle * 14.0 + uTime * 0.035), 3.0) * pow(sunDot, 3.2);
    col += vec3(0.58, 0.32, 0.18) * rays * 0.10 * (1.0 - uStorm * 0.9) * (1.0 - uDrizzle * 0.5);

    // Cool moonlight disc & halo motivating our PCFSoftShadowMap key light
    vec3 moonDir = normalize(vec3(0.46, 0.38, -0.76));
    float moonDot = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9987, 0.9992, moonDot);
    float moonCut = smoothstep(0.9988, 0.9993, dot(dir, normalize(moonDir + vec3(-0.018, 0.009, 0.0))));
    float moonHalo = pow(max(moonDot, 0.0), 34.0) * 0.18;
    float moonVis = (1.0 - uStorm * 0.88) * (1.0 - uDrizzle * 0.45);
    col += (vec3(1.15, 1.32, 1.55) * max(moonDisc - moonCut, 0.0) + vec3(0.28, 0.44, 0.68) * moonHalo) * moonVis;

    float below = smoothstep(0.01, -0.22, dir.y);
    col = mix(col, fogBase, below);

    // Moody 3-octave rain clouds catching cool moonlight & warm coral horizon rim
    if (dir.y > 0.01) {
      vec2 cloudUv = dir.xz / (dir.y + 0.15) * 0.62;
      float speed = 0.013 + uStorm * 0.026 + uDrizzle * 0.01;
      float c1 = fbm(cloudUv + vec2(uTime * speed, uTime * 0.004));
      float c2 = noise(cloudUv * 2.4 - vec2(uTime * speed * 0.65, -uTime * 0.004));
      float cloudDensity = smoothstep(0.36 - uStorm * 0.18 - uDrizzle * 0.08, 0.72, c1 * 0.72 + c2 * 0.28);
      float heightFade = smoothstep(0.03, 0.15, dir.y) * smoothstep(0.96, 0.26, dir.y);
      cloudDensity *= heightFade;

      vec3 cloudBase = mix(vec3(0.024, 0.038, 0.068), vec3(0.010, 0.016, 0.028), uStorm);
      vec3 cloudRim = mix(vec3(0.46, 0.22, 0.13), vec3(0.11, 0.15, 0.22), uStorm);
      vec3 moonRim = vec3(0.18, 0.28, 0.46) * pow(max(moonDot, 0.0), 3.0) * moonVis;
      float rimFactor = pow(sunDot, 1.8) * (1.0 - c2 * 0.42) + smoothstep(0.38, 0.05, h) * 0.65;
      vec3 cloudColor = mix(cloudBase, cloudRim, clamp(rimFactor, 0.0, 1.0) * (1.0 - uStorm * 0.65)) + moonRim;
      cloudColor += vec3(0.45, 0.62, 0.90) * uLightning * (0.4 + 0.6 * c2);
      col = mix(col, cloudColor, cloudDensity * (0.85 + uStorm * 0.12));
    }

    // Fine zenith stars
    float starVis = smoothstep(0.24, 0.72, h) * (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.55);
    if (starVis > 0.01) {
      vec2 starGrid = floor((dir.xz / max(dir.y, 0.12)) * 102.0);
      float rnd = hash(starGrid);
      if (rnd > 0.986) {
        vec2 local = fract((dir.xz / max(dir.y, 0.12)) * 102.0) - 0.5;
        float dist = length(local);
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + rnd * 90.0);
        float star = smoothstep(0.22, 0.02, dist) * twinkle;
        vec3 starCol = mix(vec3(0.45, 0.68, 0.95), vec3(0.95, 0.76, 0.52), fract(rnd * 37.0));
        col += starCol * star * starVis * 0.75;
      }
    }

    // Sweeping Shinkai shooting star arc (subtle HDR bloom tip)
    float cometCycle = fract(uTime * 0.075);
    if (cometCycle < 0.24 && uStorm < 0.5) {
      float p = cometCycle / 0.24;
      vec2 head = mix(vec2(-0.52, 0.58), vec2(0.46, 0.26), p);
      vec2 skyPos = vec2(dir.x, dir.y);
      vec2 trailDir = normalize(head - vec2(-0.52, 0.58));
      vec2 rel = skyPos - head;
      float proj = dot(rel, trailDir);
      float perp = length(rel - trailDir * proj);
      float tailMask = smoothstep(-0.26, 0.0, proj) * step(proj, 0.008);
      float width = mix(0.001, 0.008, smoothstep(-0.26, 0.0, proj));
      float glow = smoothstep(width, 0.0, perp) * tailMask * sin(p * 3.14159) * (1.0 - uStorm);
      col += mix(vec3(0.32, 0.72, 1.0), vec3(1.25, 1.02, 0.78), smoothstep(-0.20, 0.0, proj)) * glow * 1.3;
    }

    col += vec3(0.35, 0.52, 0.85) * uLightning * 0.35;

    gl_FragColor = vec4(col, 1.0);
  }
`

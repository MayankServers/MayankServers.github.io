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

    vec3 zenithDusk = vec3(0.05, 0.09, 0.20);
    vec3 midDusk = vec3(0.16, 0.22, 0.39);
    vec3 horizonDusk = vec3(0.95, 0.50, 0.36);
    vec3 horizonGold = vec3(1.0, 0.82, 0.52);

    vec3 zenithStorm = vec3(0.03, 0.05, 0.10);
    vec3 midStorm = vec3(0.10, 0.14, 0.22);
    vec3 horizonStorm = vec3(0.30, 0.24, 0.32);

    vec3 zenith = mix(zenithDusk, zenithStorm, uStorm * 0.85 + uDrizzle * 0.3);
    vec3 mid = mix(midDusk, midStorm, uStorm * 0.85 + uDrizzle * 0.32);
    vec3 horizon = mix(horizonDusk, horizonStorm, uStorm * 0.82 + uDrizzle * 0.4);

    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.26, h));
    col = mix(col, zenith, smoothstep(0.18, 0.80, h));

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunGlow = pow(sunDot, 6.0) * (1.0 - uStorm * 0.72) * (1.0 - uDrizzle * 0.35);
    float sunCore = smoothstep(0.996, 0.999, sunDot) * (1.0 - uStorm * 0.95) * (1.0 - uDrizzle * 0.6);
    col += mix(horizonDusk, horizonGold, 0.62) * sunGlow * 0.68;
    col += vec3(1.0, 0.90, 0.70) * sunCore * 1.15;

    // Subtle crepuscular dusk rays
    float rayAngle = atan(dir.x - uSunDir.x, dir.y - uSunDir.y + 0.25);
    float rays = pow(0.5 + 0.5 * sin(rayAngle * 14.0 + uTime * 0.04), 3.0) * pow(sunDot, 3.0);
    col += vec3(1.0, 0.76, 0.54) * rays * 0.14 * (1.0 - uStorm * 0.9) * (1.0 - uDrizzle * 0.5);

    // Delicate glowing crescent moon in upper-right twilight
    vec3 moonDir = normalize(vec3(0.46, 0.46, -0.76));
    float moonDot = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9986, 0.9991, moonDot);
    float moonCut = smoothstep(0.9987, 0.9992, dot(dir, normalize(moonDir + vec3(-0.024, 0.012, 0.0))));
    float moonHalo = pow(max(moonDot, 0.0), 42.0) * 0.28;
    float moonVis = (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.5);
    col += (vec3(1.0, 0.95, 0.86) * max(moonDisc - moonCut, 0.0) * 1.4 + vec3(0.75, 0.88, 1.0) * moonHalo) * moonVis;

    float below = smoothstep(0.02, -0.25, dir.y);
    col = mix(col, vec3(0.06, 0.09, 0.17), below);

    // Fast 3-octave Shinkai cumulus clouds with warm coral rim lighting
    if (dir.y > 0.01) {
      vec2 cloudUv = dir.xz / (dir.y + 0.15) * 0.58;
      float speed = 0.014 + uStorm * 0.028 + uDrizzle * 0.01;
      float c1 = fbm(cloudUv + vec2(uTime * speed, uTime * 0.005));
      float c2 = noise(cloudUv * 2.35 - vec2(uTime * speed * 0.65, -uTime * 0.004));
      float cloudDensity = smoothstep(0.36 - uStorm * 0.16 - uDrizzle * 0.08, 0.72, c1 * 0.72 + c2 * 0.28);
      float heightFade = smoothstep(0.02, 0.14, dir.y) * smoothstep(0.98, 0.28, dir.y);
      cloudDensity *= heightFade;

      vec3 cloudBase = mix(vec3(0.18, 0.24, 0.40), vec3(0.07, 0.10, 0.16), uStorm);
      vec3 cloudRim = mix(vec3(1.0, 0.66, 0.44), vec3(0.55, 0.45, 0.56), uStorm);
      float rimFactor = pow(sunDot, 1.7) * (1.0 - c2 * 0.42) + smoothstep(0.45, 0.06, h) * 0.75;
      vec3 cloudColor = mix(cloudBase, cloudRim, clamp(rimFactor, 0.0, 1.0) * (1.0 - uStorm * 0.55));
      cloudColor += vec3(0.75, 0.87, 1.0) * uLightning * (0.4 + 0.6 * c2);
      col = mix(col, cloudColor, cloudDensity * (0.82 + uStorm * 0.16));
    }

    // Twinkling twilight stars high in the zenith
    float starVis = smoothstep(0.24, 0.68, h) * (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.5);
    if (starVis > 0.01) {
      vec2 starGrid = floor((dir.xz / max(dir.y, 0.12)) * 96.0);
      float rnd = hash(starGrid);
      if (rnd > 0.985) {
        vec2 local = fract((dir.xz / max(dir.y, 0.12)) * 96.0) - 0.5;
        float dist = length(local);
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + rnd * 90.0);
        float star = smoothstep(0.24, 0.02, dist) * twinkle;
        vec3 starCol = mix(vec3(0.74, 0.90, 1.0), vec3(1.0, 0.86, 0.68), fract(rnd * 37.0));
        col += starCol * star * starVis;
      }
    }

    // Animated sweeping Shinkai shooting star / comet arc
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
      float width = mix(0.001, 0.009, smoothstep(-0.26, 0.0, proj));
      float glow = smoothstep(width, 0.0, perp) * tailMask * sin(p * 3.14159) * (1.0 - uStorm);
      col += mix(vec3(0.45, 0.85, 1.0), vec3(1.0, 0.88, 0.72), smoothstep(-0.22, 0.0, proj)) * glow * 2.4;
    }

    col += vec3(0.62, 0.79, 1.0) * uLightning * 0.32;

    gl_FragColor = vec4(col, 1.0);
  }
`

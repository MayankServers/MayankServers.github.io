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
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // Shinkai Dusk palette: deep twilight slate -> rainy indigo -> coral sunset
    vec3 zenithDusk = vec3(0.06, 0.10, 0.21);
    vec3 midDusk = vec3(0.16, 0.22, 0.37);
    vec3 horizonDusk = vec3(0.92, 0.49, 0.37);
    vec3 horizonGold = vec3(1.0, 0.80, 0.50);

    vec3 zenithStorm = vec3(0.04, 0.06, 0.11);
    vec3 midStorm = vec3(0.11, 0.15, 0.23);
    vec3 horizonStorm = vec3(0.32, 0.25, 0.33);

    vec3 zenith = mix(zenithDusk, zenithStorm, uStorm * 0.85 + uDrizzle * 0.3);
    vec3 mid = mix(midDusk, midStorm, uStorm * 0.85 + uDrizzle * 0.32);
    vec3 horizon = mix(horizonDusk, horizonStorm, uStorm * 0.82 + uDrizzle * 0.4);

    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
    col = mix(col, zenith, smoothstep(0.18, 0.82, h));

    // Warm sunset bloom directly toward the sun direction
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunGlow = pow(sunDot, 7.0) * (1.0 - uStorm * 0.72) * (1.0 - uDrizzle * 0.35);
    float sunCore = smoothstep(0.9965, 0.9992, sunDot) * (1.0 - uStorm * 0.95) * (1.0 - uDrizzle * 0.6);
    col += mix(horizonDusk, horizonGold, 0.6) * sunGlow * 0.62;
    col += vec3(1.0, 0.88, 0.68) * sunCore * 1.1;

    // Below horizon blend into deep slate mist
    float below = smoothstep(0.02, -0.25, dir.y);
    col = mix(col, vec3(0.07, 0.10, 0.18), below);

    // Layered Shinkai drifting clouds with coral/tungsten undersides
    if (dir.y > 0.01) {
      vec2 cloudUv = dir.xz / (dir.y + 0.16) * 0.65;
      float speed = 0.012 + uStorm * 0.024 + uDrizzle * 0.008;
      float c1 = fbm(cloudUv + vec2(uTime * speed, uTime * 0.004));
      float c2 = fbm(cloudUv * 1.85 - vec2(uTime * speed * 0.65, -uTime * 0.003));
      float cloudDensity = smoothstep(0.36 - uStorm * 0.16 - uDrizzle * 0.08, 0.72, c1 * 0.65 + c2 * 0.35);
      float heightFade = smoothstep(0.02, 0.16, dir.y) * smoothstep(0.98, 0.28, dir.y);
      cloudDensity *= heightFade;

      vec3 cloudBase = mix(vec3(0.18, 0.23, 0.38), vec3(0.08, 0.10, 0.16), uStorm);
      vec3 cloudRim = mix(vec3(1.0, 0.64, 0.44), vec3(0.55, 0.45, 0.56), uStorm);
      float rimFactor = pow(sunDot, 1.8) * (1.0 - c2 * 0.45) + smoothstep(0.42, 0.06, h) * 0.7;
      vec3 cloudColor = mix(cloudBase, cloudRim, clamp(rimFactor, 0.0, 1.0) * (1.0 - uStorm * 0.55));
      cloudColor += vec3(0.75, 0.87, 1.0) * uLightning * (0.4 + 0.6 * c2);
      col = mix(col, cloudColor, cloudDensity * (0.78 + uStorm * 0.18));
    }

    // Subtle twinkling twilight stars high in the sky
    float starVis = smoothstep(0.28, 0.72, h) * (1.0 - uStorm * 0.92) * (1.0 - uDrizzle * 0.55);
    if (starVis > 0.01) {
      vec2 starGrid = floor((dir.xz / max(dir.y, 0.12)) * 95.0);
      float rnd = hash(starGrid);
      if (rnd > 0.986) {
        vec2 local = fract((dir.xz / max(dir.y, 0.12)) * 95.0) - 0.5;
        float dist = length(local);
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.9 + rnd * 90.0);
        float star = smoothstep(0.22, 0.02, dist) * twinkle;
        vec3 starCol = mix(vec3(0.75, 0.90, 1.0), vec3(1.0, 0.85, 0.68), fract(rnd * 37.0));
        col += starCol * star * starVis * 0.9;
      }
    }

    // Lightning flash across clouds during heavy storm
    col += vec3(0.62, 0.79, 1.0) * uLightning * 0.32;

    gl_FragColor = vec4(col, 1.0);
  }
`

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

/**
 * Dual-mode rain puddle shader strictly clipped by uPuddleMask (zero plastic sheen over dry roof):
 * - High tier (uOnlyRings > 0.5): Real planar MeshReflectorMaterial renders underneath; draw only delicate raindrop rings.
 * - Med tier (uOnlyRings < 0.5): Single-pass, zero-overhead Fresnel puddle reflection shader reflecting the
 *   Blade Runner 2049 dusk sky, actual world-space glowing signs (DEV.LAB, ANIME 129+), vending machine coral/cyan
 *   glow, kiosk doorway, streetlamps, and distant skyscraper window strips — wave-distorted by rain ripples.
 */
export const puddleRippleFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uStorm;
  uniform float uDrizzle;
  uniform float uLightning;
  uniform float uOnlyRings;
  uniform sampler2D uPuddleMask;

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
    vec2 center = (vec2(hash(id + 3.1), hash(id + 7.4)) - 0.5) * 0.44;
    float d = length(local - center);
    float radius = t * 0.44;
    return smoothstep(0.022, 0.0, abs(d - radius)) * (1.0 - t) * step(0.76, rnd);
  }

  void main() {
    float mask = texture2D(uPuddleMask, vUv).r;
    if (mask < 0.04) discard;

    // Aspect-corrected UVs (46x26m deck -> 1.77 ratio) so raindrop rings stay circular
    vec2 aspUv = vUv * vec2(1.77, 1.0);
    float r1 = rippleRing(aspUv, 12.0, 0.52, 1.3);
    float r2 = rippleRing(aspUv, 19.0, 0.78, 19.7);
    float ring = clamp(r1 + r2 * 0.45, 0.0, 1.0);

    // High tier: planar MeshReflectorMaterial sits beneath — render delicate sparse raindrop rings
    if (uOnlyRings > 0.5) {
      float rightBias = smoothstep(-6.0, 7.0, vWorldPos.x);
      float dxCenter = (vWorldPos.x - 0.5) * 0.28;
      vec3 ringCol = mix(vec3(1.0, 0.26, 0.84), vec3(0.14, 0.90, 1.0), rightBias);
      ringCol = mix(ringCol, vec3(1.0, 0.54, 0.20), exp(-(dxCenter * dxCenter)) * 0.50);
      float a = ring * mask * clamp(uIntensity, 0.10, 1.0) * 0.18;
      gl_FragColor = vec4(ringCol * a * 1.1, a);
      return;
    }

    // Med tier: True view-vector Fresnel + dark glossy wet-asphalt reflection of ALL neon zones
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 reflDir = reflect(-viewDir, vec3(0.0, 1.0, 0.0));
    float ndv = clamp(viewDir.y, 0.0, 1.0);
    float fresnel = mix(0.28, 0.88, pow(max(0.0001, 1.0 - ndv), 2.6));

    // Horizontally elongated wind + raindrop ripple distortion
    float w1 = sin(vWorldPos.x * 2.8 + vWorldPos.z * 9.5 + uTime * 2.1);
    float w2 = cos(vWorldPos.x * 4.2 - vWorldPos.z * 14.0 - uTime * 1.7);
    vec2 distort = vec2(w1 * 0.032 + w2 * 0.018, w2 * 0.022) * (0.42 + uIntensity * 0.52)
                 + vec2(ring * 0.05);

    // Dark high-contrast purple-orange sunset sky reflection gradient (never milky!)
    float elev = clamp(reflDir.y * 3.0 + distort.y, 0.0, 1.0);
    vec3 horizonCol = mix(vec3(0.46, 0.14, 0.035), vec3(0.04, 0.035, 0.08), uStorm * 0.8 + uDrizzle * 0.35);
    vec3 midCol = mix(vec3(0.16, 0.035, 0.18), vec3(0.02, 0.015, 0.05), uStorm * 0.8);
    vec3 zenithCol = mix(vec3(0.02, 0.018, 0.09), vec3(0.01, 0.01, 0.03), uStorm * 0.8);
    vec3 reflCol = mix(horizonCol, midCol, smoothstep(0.0, 0.38, elev));
    reflCol = mix(reflCol, zenithCol, smoothstep(0.28, 0.85, elev));
    reflCol += vec3(0.32, 0.38, 0.72) * uLightning * 0.45;

    // Crisp multi-color vertical neon skyscraper reflection streaks across puddles
    float az = (reflDir.x + distort.x * 1.8) * 22.0;
    float colId = floor(az);
    float lx = fract(az) - 0.5;
    float cSeed = hash(vec2(colId, 9.1));
    float bldgMask = smoothstep(0.42, 0.06, abs(lx)) * step(0.42, cSeed) * smoothstep(0.68, 0.02, elev);
    float winRows = smoothstep(0.32, 0.88, sin(elev * 68.0 + cSeed * 20.0));
    float hueRoll = fract(cSeed * 13.7);
    vec3 winTint = hueRoll < 0.28 ? vec3(0.0, 0.90, 1.0)
                 : hueRoll < 0.54 ? vec3(1.0, 0.14, 0.78)
                 : hueRoll < 0.72 ? vec3(0.12, 0.46, 1.0)
                 : hueRoll < 0.86 ? vec3(0.54, 0.20, 1.0)
                 : vec3(1.0, 0.44, 0.14);
    reflCol += winTint * bldgMask * (0.22 + 0.68 * winRows) * 0.56;

    // Local real rooftop light/sign pools computed at exact prop XZ footprints (wave-distorted!)
    vec2 pXZ = vWorldPos.xz + distort * 2.2;

    // Far-left hot pink/magenta neon reflection (from 新德里 2099 sign & left neon tower)
    float leftMagD = length((pXZ - vec2(-6.6, -1.3)) * vec2(0.36, 0.34));
    reflCol += vec3(1.0, 0.12, 0.76) * exp(-leftMagD * leftMagD * 1.35) * 0.78;

    // Left-mid electric blue architectural reflection
    float blueD = length((pXZ - vec2(-3.4, -2.8)) * vec2(0.48, 0.42));
    reflCol += vec3(0.10, 0.46, 1.0) * exp(-blueD * blueD * 1.4) * 0.52;

    // Center-left warm orange reflection (DEV.LAB billboard + sunset valley)
    float devD = length((pXZ - vec2(-0.3, -1.6)) * vec2(0.40, 0.30));
    reflCol += vec3(1.0, 0.40, 0.10) * exp(-devD * devD * 1.35) * 0.82;

    // Deep violet central mid reflection blend
    float vioD = length((pXZ - vec2(1.8, -3.2)) * vec2(0.44, 0.40));
    reflCol += vec3(0.50, 0.18, 1.0) * exp(-vioD * vioD * 1.45) * 0.42;

    // ANIME 129+ bright electric cyan holographic reflection
    float animeD = length((pXZ - vec2(3.6, -2.4)) * vec2(0.46, 0.36));
    reflCol += vec3(0.0, 0.88, 1.0) * exp(-animeD * animeD * 1.35) * 0.80;

    // Vending machine strong hot-pink + cyan + warm illumination spill
    float vendD = length((pXZ - vec2(6.9, -3.2)) * vec2(0.42, 0.36));
    float vendSpill = exp(-vendD * vendD * 1.25);
    vec3 vendCol = mix(vec3(0.0, 0.88, 1.0), vec3(1.0, 0.14, 0.78), smoothstep(6.2, 8.0, pXZ.x));
    vendCol = mix(vendCol, vec3(1.0, 0.66, 0.32), smoothstep(0.68, 0.98, vendSpill) * 0.30);
    reflCol += vendCol * vendSpill * 0.88;

    // Parapet beacon red glint (avoid pow(0, ...) NaN in GLSL ES)
    float beaconD = length((pXZ - vec2(-1.4, -8.2)) * vec2(0.55, 1.1));
    float bp = max(0.0, sin(uTime * 1.45));
    float beaconPulse = bp * bp * bp;
    reflCol += vec3(1.0, 0.20, 0.16) * exp(-beaconD * beaconD * 1.8) * (0.14 + 0.32 * beaconPulse);

    // Subtle raindrop ring glint tinted by local neon
    vec3 ringTint = mix(vec3(1.0, 0.24, 0.84), vec3(0.08, 0.88, 1.0), smoothstep(-6.0, 7.0, vWorldPos.x));
    reflCol += ringTint * ring * uIntensity * 0.24;

    // Smooth non-repeating wet-asphalt micro-variation (no grid, no blocky pixels)
    vec2 gp = vWorldPos.xz * 1.45;
    vec2 gi = floor(gp);
    vec2 gf = fract(gp);
    gf = gf * gf * (3.0 - 2.0 * gf);
    float n0 = mix(mix(hash(gi), hash(gi + vec2(1.0, 0.0)), gf.x),
                   mix(hash(gi + vec2(0.0, 1.0)), hash(gi + vec2(1.0, 1.0)), gf.x), gf.y);
    float grit = 0.88 + 0.22 * n0;
    vec3 finalCol = mix(vec3(0.012, 0.012, 0.028), reflCol * 0.64 * grit, 0.84);
    float alpha = mask * clamp(fresnel * 0.62 + ring * 0.08, 0.0, 0.68);
    gl_FragColor = vec4(finalCol, alpha);
  }
`

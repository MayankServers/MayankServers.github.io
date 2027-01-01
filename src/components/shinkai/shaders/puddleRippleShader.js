export const puddleRippleVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * wp;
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
    return smoothstep(0.025, 0.0, abs(d - radius)) * (1.0 - t) * step(0.40, rnd);
  }

  void main() {
    float mask = texture2D(uPuddleMask, vUv).r;
    if (mask < 0.04) discard;

    // Aspect-corrected UVs (46x26m deck -> 1.77 ratio) so raindrop rings stay circular
    vec2 aspUv = vUv * vec2(1.77, 1.0);
    float r1 = rippleRing(aspUv, 24.0, 0.58, 1.3);
    float r2 = rippleRing(aspUv, 36.0, 0.85, 19.7);
    float ring = clamp(r1 + r2 * 0.55, 0.0, 1.0);

    // High tier: planar MeshReflectorMaterial sits beneath — render delicate rings only
    if (uOnlyRings > 0.5) {
      vec3 ringCol = mix(vec3(0.58, 0.76, 1.0), vec3(1.0, 0.70, 0.46), vUv.y);
      float a = ring * mask * clamp(uIntensity, 0.08, 1.0) * 0.34;
      gl_FragColor = vec4(ringCol * a * 1.15, a);
      return;
    }

    // Med tier: True view-vector Fresnel + distorted reflection of actual nearby light sources
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 reflDir = reflect(-viewDir, vec3(0.0, 1.0, 0.0));
    float ndv = clamp(viewDir.y, 0.0, 1.0);
    float fresnel = mix(0.24, 0.88, pow(1.0 - ndv, 3.2));

    // Organic wind + raindrop ripple distortion (distorts reflected neon signs & sky)
    float w1 = sin(vWorldPos.x * 5.8 + vWorldPos.z * 3.4 + uTime * 2.1);
    float w2 = cos(vWorldPos.x * 4.2 - vWorldPos.z * 6.5 - uTime * 1.7);
    vec2 distort = vec2(w1 * 0.04 + w2 * 0.025, w2 * 0.035) * (0.35 + uIntensity * 0.65)
                 + vec2(ring * 0.075);

    // Blade Runner 2049 dusk sky reflection gradient matching reflected elevation
    float elev = clamp(reflDir.y * 2.8 + distort.y, 0.0, 1.0);
    vec3 horizonCol = mix(vec3(0.42, 0.16, 0.08), vec3(0.05, 0.07, 0.13), uStorm * 0.8 + uDrizzle * 0.35);
    vec3 midCol = mix(vec3(0.20, 0.08, 0.19), vec3(0.03, 0.04, 0.09), uStorm * 0.8);
    vec3 zenithCol = mix(vec3(0.03, 0.03, 0.10), vec3(0.01, 0.015, 0.035), uStorm * 0.8);
    vec3 reflCol = mix(horizonCol, midCol, smoothstep(0.0, 0.42, elev));
    reflCol = mix(reflCol, zenithCol, smoothstep(0.32, 0.92, elev));
    reflCol += vec3(0.42, 0.56, 0.95) * uLightning * 0.55;

    // Distant skyscraper neon window reflection streaks along reflected ray azimuth
    float az = (reflDir.x + distort.x * 1.6) * 14.0;
    float colId = floor(az);
    float lx = fract(az) - 0.5;
    float cSeed = hash(vec2(colId, 9.1));
    float bldgMask = smoothstep(0.44, 0.06, abs(lx)) * step(0.48, cSeed) * smoothstep(0.55, 0.04, elev);
    float winRows = smoothstep(0.4, 0.9, sin(elev * 42.0 + cSeed * 20.0));
    vec3 winTint = fract(cSeed * 13.7) < 0.55 ? vec3(1.0, 0.62, 0.32) : vec3(0.35, 0.80, 1.0);
    reflCol += winTint * bldgMask * (0.28 + 0.52 * winRows) * 0.28;

    // Local real rooftop light/sign pools computed at exact prop XZ footprints (distorted!)
    vec2 pXZ = vWorldPos.xz + distort * 2.4;

    // Vending machine coral/cyan glow (pos [7.4, -6.2], reflects toward [5.8..7.2, -3.0..-5.0])
    float vendD = length((pXZ - vec2(6.35, -4.35)) * vec2(0.52, 0.46));
    float vendSpill = exp(-vendD * vendD * 1.15);
    vec3 vendCol = mix(vec3(1.0, 0.42, 0.26), vec3(0.30, 0.82, 1.0), smoothstep(5.8, 7.1, pXZ.x));
    reflCol += vendCol * vendSpill * 0.92;

    // ANIME 129+ cool cyan holographic billboard reflection (pos ~[3.4, -8.2])
    float animeD = length((pXZ - vec2(2.85, -5.95)) * vec2(0.62, 0.72));
    reflCol += vec3(0.32, 0.82, 1.0) * exp(-animeD * animeD * 1.35) * 0.72;

    // DEV.LAB warm amber billboard reflection (pos ~[-0.6, -8.2])
    float devD = length((pXZ - vec2(0.45, -2.55)) * vec2(0.55, 0.58));
    reflCol += vec3(1.0, 0.62, 0.30) * exp(-devD * devD * 1.65) * 0.46;

    // Warm kiosk doorway reflection (pos ~[-5.2, -4.5])
    float kioskD = length((pXZ - vec2(-4.45, -2.45)) * vec2(0.65, 0.68));
    reflCol += vec3(1.0, 0.68, 0.32) * exp(-kioskD * kioskD * 1.25) * 0.78;

    // Parapet skyline beacon subtle red glint
    float beaconD = length((pXZ - vec2(-1.4, -8.2)) * vec2(0.55, 1.1));
    float beaconPulse = pow(max(0.0, sin(uTime * 1.45)), 3.0);
    reflCol += vec3(1.0, 0.24, 0.16) * exp(-beaconD * beaconD * 1.8) * (0.18 + 0.42 * beaconPulse);

    // Subtle crisp raindrop ring glint on top of distorted reflection
    vec3 ringTint = mix(vec3(0.55, 0.78, 1.0), vec3(1.0, 0.74, 0.48), vUv.y);
    reflCol += ringTint * ring * uIntensity * 0.42;

    // Dark calm rainwater tint + crisp Fresnel opacity (never washes out dry concrete!)
    vec3 finalCol = mix(vec3(0.02, 0.03, 0.05), reflCol, 0.85);
    float alpha = mask * clamp(fresnel * 0.82 + ring * 0.18, 0.0, 0.82);
    gl_FragColor = vec4(finalCol, alpha);
  }
`

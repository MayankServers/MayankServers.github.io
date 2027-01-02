export const hologramVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`

export const hologramFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uOpacity;
  uniform float uPhase;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  float hash11(float p) {
    return fract(sin(p * 127.1) * 43758.5453123);
  }

  void main() {
    float t = uTime + uPhase;
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.4);
    float scanFine = 0.86 + 0.14 * sin(vUv.y * 220.0 + t * 5.2);
    float scanWide = 0.94 + 0.06 * sin(vUv.y * 28.0 - t * 2.1);
    float sweep = smoothstep(0.09, 0.0, abs(fract((vUv.y * 0.85) - t * 0.18) - 0.5));

    // Rare subtle power flicker
    float glitchSlot = floor(t * 7.5);
    float flick = hash11(glitchSlot) > 0.955 ? 0.72 + 0.28 * hash11(glitchSlot + 3.1) : 1.0;

    vec3 col = mix(uColor, uAccent, vUv.y * 0.42 + fresnel * 0.34);
    col += uAccent * sweep * 0.14;
    float edge = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x)
               * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
    float border = (1.0 - edge) * 0.85;
    float alpha = (uOpacity * scanFine * scanWide + fresnel * 0.22 + border * 0.56 + sweep * 0.06) * flick;
    gl_FragColor = vec4(col * flick * 0.98, clamp(alpha, 0.0, 0.85));
  }
`

export const hologramFaceFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform float uPhase;
  uniform float uBoost;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  float hash11(float p) {
    return fract(sin(p * 127.1) * 43758.5453123);
  }

  void main() {
    float t = uTime + uPhase;
    // Occasional micro-flicker & subtle horizontal scan tear
    float slot = floor(t * 8.0);
    float tearActive = step(0.972, hash11(slot));
    float tearBand = smoothstep(0.04, 0.0, abs(vUv.y - hash11(slot + 1.7)));
    vec2 uv = vUv;
    uv.x += tearActive * tearBand * (hash11(slot + 5.3) - 0.5) * (0.020 + uBoost * 0.010);

    // Subtle RGB chromatic edge split during tear or at grazing angles
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 3.0);
    float ca = 0.0012 + tearActive * tearBand * 0.004 + fresnel * 0.0016 + uBoost * 0.0008;
    float r = texture2D(uMap, uv + vec2(ca, 0.0)).r;
    vec4 base = texture2D(uMap, uv);
    float b = texture2D(uMap, uv - vec2(ca, 0.0)).b;

    vec3 col = vec3(r, base.g, b) * (0.96 + uBoost * 0.16);

    // Animated scanlines + subtle digital UI refresh sweep bar
    float scanSpeed = 6.5 + uBoost * 5.0;
    float scan = (0.94 - uBoost * 0.03) + (0.06 + uBoost * 0.03) * sin(vUv.y * 250.0 - t * scanSpeed);
    float refreshBar = smoothstep(0.075 + uBoost * 0.035, 0.0, abs(fract(vUv.y - t * (0.17 + uBoost * 0.14)) - 0.5));
    float flick = hash11(floor(t * 11.0)) > 0.972 ? 0.88 : 1.0;

    col = col * scan * flick + uAccent * refreshBar * (0.06 + uBoost * 0.14) * base.a;
    float alpha = base.a * (0.97 + 0.03 * scan) * flick;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

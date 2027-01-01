export const skylineWindowVertexShader = /* glsl */ `
  attribute float aPartType;
  attribute float aSeed;
  attribute float aColorTemp;
  attribute vec3 aTierHeight;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartType;
  varying float vSeed;
  varying float vColorTemp;
  varying vec3 vTierHeight;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vPartType = aPartType;
    vSeed = aSeed;
    vColorTemp = aColorTemp;
    vTierHeight = aTierHeight;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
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
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartType;
  varying float vSeed;
  varying float vColorTemp;
  varying vec3 vTierHeight;

  const float PI = 3.14159265359;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  // Approximate GGX specular lobe for crisp curtain-wall glass (roughness = 0.12)
  float ggxSpec(vec3 N, vec3 V, vec3 L, float roughness) {
    vec3 H = normalize(V + L);
    float ndh = max(dot(N, H), 0.0);
    float ndl = max(dot(N, L), 0.0);
    float a = roughness * roughness;
    float a2 = a * a;
    float denom = ndh * ndh * (a2 - 1.0) + 1.0;
    return (a2 / max(PI * denom * denom, 0.0001)) * ndl;
  }

  // Single-pass ray-box interior parallax room mapping (zero extra geometry or textures)
  vec3 sampleInteriorRoom(vec2 cellUv, vec3 localRay, vec2 cellId, float litLevel, vec3 lampCol) {
    // Flip ray z so positive points inward into the room box
    vec3 ray = localRay;
    ray.z = max(abs(ray.z), 0.08);
    float depth = 0.68;

    // Intersect interior room planes: back wall (z=depth), ceiling (y=1), floor (y=0), left/right (x=0,1)
    float tz = depth / ray.z;
    float tx = ray.x > 0.0 ? (1.0 - cellUv.x) / ray.x : (ray.x < 0.0 ? -cellUv.x / ray.x : 1e4);
    float ty = ray.y > 0.0 ? (1.0 - cellUv.y) / ray.y : (ray.y < 0.0 ? -cellUv.y / ray.y : 1e4);

    float tMin = min(tz, min(tx, ty));
    vec3 hit = vec3(cellUv, 0.0) + vec3(ray.x, ray.y, ray.z) * tMin;

    // Room ambient occlusion (darker deep in corners & near spandrel edge)
    float backAo = smoothstep(0.0, 0.9, 1.0 - hit.z / depth);
    float roomRnd = hash12(cellId + vec2(vSeed * 41.0, 7.3));

    vec3 col = vec3(0.0);
    if (abs(tMin - ty) < 0.0005 && ray.y > 0.0) {
      // Ceiling with recessed fluorescent / tungsten troffer strips
      float stripX = smoothstep(0.32, 0.08, abs(fract(hit.x * 2.0) - 0.5));
      float stripZ = step(0.18, hit.z / depth) * step(hit.z / depth, 0.85);
      float troffer = stripX * stripZ;
      col = lampCol * (0.28 + troffer * 1.15);
    } else if (abs(tMin - ty) < 0.0005) {
      // Dark carpeted floor with warm bounce pool from overhead fixtures
      col = lampCol * (0.14 + 0.16 * backAo) * vec3(0.75, 0.72, 0.78);
    } else if (abs(tMin - tz) < 0.0005) {
      // Back wall with subtle architectural partition/desk silhouettes
      float wallGrad = 0.35 + 0.65 * smoothstep(0.0, 0.95, hit.y);
      float deskBand = step(hit.y, 0.28 + 0.14 * roomRnd);
      float pillar = step(0.86, fract(hit.x * (2.0 + floor(roomRnd * 2.0))));
      col = lampCol * (0.42 * wallGrad) * (1.0 - deskBand * 0.52) * (1.0 - pillar * 0.45);
    } else {
      // Side drywall partition wall
      float sideGrad = 0.28 + 0.72 * smoothstep(0.0, 0.95, hit.y);
      col = lampCol * 0.32 * sideGrad * (0.45 + 0.55 * backAo);
    }

    // Subtle interior venetian blinds / drapery on select upper-window panes
    float hasBlinds = step(0.62, hash21(cellId + 3.1));
    float blindMask = mix(1.0, 0.46 + 0.54 * step(0.55, fract(cellUv.y * 8.0)), hasBlinds * step(0.45, cellUv.y));
    // Soft vignette toward window frame edge
    float edgeAo = smoothstep(0.0, 0.14, cellUv.x) * smoothstep(1.0, 0.86, cellUv.x)
                 * smoothstep(0.0, 0.16, cellUv.y) * smoothstep(1.0, 0.84, cellUv.y);

    return col * litLevel * blindMask * (0.38 + 0.62 * edgeAo);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float isSide = 1.0 - step(0.68, abs(N.y));
    float isRoof = step(0.68, N.y);

    // Motivated deep-blue moonlight key + warm sunset horizon rim (aligned exactly with ShinkaiScene)
    vec3 moonDir = normalize(vec3(-0.68, 0.56, -0.42));
    vec3 rimDir = normalize(vec3(0.32, 0.14, -1.0));
    float ndlMoon = max(dot(N, moonDir), 0.0);
    float ndlRim = max(dot(N, rimDir), 0.0) * (1.0 - uStorm * 0.72);
    float fresnel = pow(1.0 - max(dot(V, N), 0.0), 4.0);

    // Shared Blade Runner 2049 sky reflection (deep navy-blue zenith -> muted magenta mid -> warm orange horizon)
    vec3 reflDir = reflect(-V, N);
    float rH = clamp(reflDir.y * 0.85 + 0.28, 0.0, 1.0);
    vec3 skyHorizon = mix(vec3(0.58, 0.24, 0.095), vec3(0.06, 0.075, 0.14), uStorm * 0.84 + uDrizzle * 0.34);
    vec3 skyMidRefl = mix(vec3(0.18, 0.085, 0.195), vec3(0.028, 0.028, 0.068), uStorm * 0.82);
    vec3 skyZenith = mix(vec3(0.032, 0.048, 0.145), vec3(0.010, 0.018, 0.046), uStorm * 0.82);
    vec3 envRefl = mix(skyHorizon, skyMidRefl, smoothstep(0.0, 0.34, rH));
    envRefl = mix(envRefl, skyZenith, smoothstep(0.32, 0.72, rH));
    envRefl += vec3(0.52, 0.62, 1.0) * uLightning * 0.82;

    // Subtle city-window specular twinkle reflected across glossy glass facades
    float twinkleSeed = hash21(floor(vec2(reflDir.x * 22.0, reflDir.y * 34.0)) + floor(vSeed * 29.0));
    envRefl += mix(vec3(1.0, 0.64, 0.36), vec3(0.44, 0.82, 1.0), fract(twinkleSeed * 7.7))
             * step(0.88, twinkleSeed) * 0.13;

    // Normalized height [0..1] along the full tower for street bounce & podium transitions
    float normH = clamp(vLocalPos.y, 0.0, 1.0);
    // Warm orange/sodium street-level upward bounce along the lower third of buildings
    float streetBounce = exp(-normH * 4.2) * (0.55 + 0.45 * max(-N.y * 0.4 + 0.6, 0.0));
    vec3 streetGlowCol = mix(vec3(1.0, 0.48, 0.24), vec3(0.46, 0.60, 0.92), uStorm * 0.58);

    // Physical facade grid scale driven by each tower's actual world width & height
    float worldU = vUv.x * max(vTierHeight.x, vTierHeight.z);
    float worldV = vUv.y * vTierHeight.y;
    // Architectural bay size: ~1.15m wide mullions, ~0.88m floor-to-floor rhythm
    vec2 gridUv = vec2(worldU * 0.88, worldV * 1.12);
    vec2 cellId = floor(gridUv);
    vec2 cellUv = fract(gridUv);

    vec3 col = vec3(0.0);

    if (isRoof > 0.5) {
      // Dark tar-gravel architectural rooftop membrane with deep-blue sky ambient + moonlight rim
      float grit = hash21(floor(vUv * 28.0) + floor(vSeed * 53.0)) * 0.08;
      vec3 roofBase = vec3(0.036, 0.048, 0.078) + grit * 0.18;
      col = roofBase * (0.78 + ndlMoon * vec3(0.55, 0.78, 1.15) * 1.15);
    } else if (vPartType > 1.5 && vPartType < 2.5) {
      // PartType 2: Recessed dark mechanical louver floors
      float louver = 0.45 + 0.55 * step(0.42, fract(worldV * 7.5));
      float vertFin = step(0.92, fract(worldU * 0.6));
      vec3 louverCol = vec3(0.028, 0.042, 0.068) * louver + vec3(0.040, 0.056, 0.088) * vertFin;
      col = louverCol * (0.72 + ndlMoon * vec3(0.52, 0.74, 1.1) * 1.15 + ndlRim * vec3(1.0, 0.48, 0.24) * 0.62);
      col += streetGlowCol * streetBounce * 0.08;
    } else if (vPartType > 0.5 && vPartType < 1.5) {
      // PartType 1: Weathered brutalist precast concrete / brushed aluminum columns, balconies, pipes & parapets
      float grain = hash21(floor(vec2(worldU * 6.0, worldV * 6.0)) + floor(vSeed * 17.0));
      float macroWear = hash21(floor(vec2(worldU * 0.8, worldV * 0.4)) + floor(vSeed * 31.0));
      // Subtle vertical rain-streak dirt & oxidized rust bleeding under panel ledges
      float streakCol = hash21(vec2(floor(worldU * 2.8), floor(vSeed * 43.0)));
      float rainStreak = smoothstep(0.68, 0.94, streakCol) * (1.0 - fract(worldV * 0.52));
      float panelSeam = step(0.95, fract(worldU * 0.48)) + step(0.94, fract(worldV * 0.52));

      vec3 concreteTone = mix(vec3(0.052, 0.064, 0.095), vec3(0.082, 0.088, 0.118), fract(vSeed * 5.3));
      vec3 rustTint = vec3(0.115, 0.056, 0.036);
      vec3 baseTone = mix(concreteTone, rustTint, rainStreak * step(0.75, macroWear) * 0.42);
      baseTone *= (0.84 + grain * 0.24 - rainStreak * 0.15) * (1.0 - clamp(panelSeam, 0.0, 1.0) * 0.34);

      // Subtle architectural podium storefront warmth near street level
      float isLobby = step(vLocalPos.y, 0.055) * step(0.32, fract(worldU * 0.55)) * step(0.28, fract(worldV * 1.1)) * step(0.42, vSeed);
      vec3 litMetal = baseTone * (0.62 + ndlMoon * vec3(0.56, 0.76, 1.12) * 1.25 + ndlRim * vec3(1.0, 0.48, 0.26) * 0.72);
      litMetal += envRefl * (0.07 + fresnel * 0.18);
      litMetal += vec3(0.95, 0.62, 0.32) * isLobby * 0.32;
      litMetal += streetGlowCol * streetBounce * 0.18;
      col = litMetal;
    } else {
      // PartType 0 (Curtain-Wall Shaft) & PartType 3 (Crown Glass / Skybridge Glazing)
      bool isAccentTier = vPartType > 2.5;
      float camDist = length(cameraPosition - vWorldPos);

      // Distinct architectural mullions: vertical anodized aluminum fins, heavy pilasters & recessed sill frames
      float vMullion = step(cellUv.x, 0.095) + step(0.905, cellUv.x);
      float hSpandrel = step(cellUv.y, 0.22) + step(0.94, cellUv.y);
      float isHeavyCol = step(3.0, mod(cellId.x, 4.0)) * step(cellUv.x, 0.16);
      float frameMask = clamp(vMullion + hSpandrel + isHeavyCol, 0.0, 1.0);
      // Inner recessed window bezel AO ring for crisp frame depth
      float bezelShadow = smoothstep(0.095, 0.135, cellUv.x) * smoothstep(0.905, 0.865, cellUv.x)
                        * smoothstep(0.22, 0.265, cellUv.y) * smoothstep(0.94, 0.895, cellUv.y);

      float colTone = 0.048 + 0.024 * fract(vSeed * 9.7);
      vec3 frameBase = vec3(colTone, colTone * 1.18, colTone * 1.52);
      vec3 frameCol = frameBase * (0.62 + ndlMoon * vec3(0.58, 0.78, 1.14) * 1.2 + ndlRim * vec3(1.0, 0.48, 0.26) * 0.68);
      frameCol += envRefl * 0.10;
      frameCol += streetGlowCol * streetBounce * 0.12;

      // Dark tinted reflective curtain-wall glass (roughness 0.12, metalness 0.85)
      vec3 glassTint = mix(vec3(0.026, 0.052, 0.098), vec3(0.020, 0.038, 0.076), fract(vSeed * 3.1));
      float specMoon = ggxSpec(N, V, moonDir, 0.12);
      float specRim = ggxSpec(N, V, rimDir, 0.16) * (1.0 - uStorm * 0.72);
      float glassFresnel = 0.16 + 0.78 * fresnel;
      vec3 glassRefl = glassTint * 0.42 + envRefl * (0.66 + 0.54 * glassFresnel)
                     + vec3(0.62, 0.80, 1.10) * specMoon * 0.46
                     + vec3(1.0, 0.54, 0.28) * specRim * 0.34;
      glassRefl += streetGlowCol * streetBounce * 0.10;

      // Organic, irregular office lighting clustered by floor bands and 3-bay suites
      float floorBand = hash21(vec2(cellId.y, floor(vSeed * 97.0)));
      float suiteGroup = floor(cellId.x / 3.0);
      float suiteRnd = hash21(vec2(suiteGroup, cellId.y * 1.37 + floor(vSeed * 61.0)));
      float bayRnd = hash21(cellId + floor(vSeed * 31.0));

      float floorActive = smoothstep(0.24, 0.46, floorBand);
      float suiteActive = step(0.42 - floorActive * 0.22, suiteRnd);
      float bayActive = step(0.22, bayRnd);
      float occupied = floorActive * suiteActive * bayActive;
      if (isAccentTier) {
        occupied = max(occupied, 0.52 * step(0.34, suiteRnd));
      }

      float switchOff = step(0.955, bayRnd) * step(0.75, sin(uTime * 0.65 + bayRnd * 48.0));
      occupied *= (1.0 - switchOff * 0.72);

      // Realistic color temperatures: warm tungsten (2700-3200K), cool fluorescent (4500-5500K), rare muted cyan/amber accents
      float tempRoll = clamp(hash21(vec2(suiteGroup, cellId.y + 4.9)) + (vColorTemp - 0.5) * 0.68, 0.0, 1.0);
      vec3 lampCol;
      if (tempRoll < 0.42) {
        lampCol = vec3(1.0, 0.72, 0.42);
      } else if (tempRoll < 0.64) {
        lampCol = vec3(1.0, 0.84, 0.60);
      } else if (tempRoll < 0.91) {
        lampCol = vec3(0.76, 0.88, 1.0);
      } else if (tempRoll < 0.965) {
        lampCol = vec3(0.38, 0.80, 0.96);
      } else {
        lampCol = vec3(1.0, 0.56, 0.34);
      }

      float peakCluster = step(0.88, suiteRnd) * step(0.76, floorBand);
      float litIntensity = occupied * (0.26 + 0.40 * bayRnd + peakCluster * 0.48);

      vec3 interior = vec3(0.0);
      if (litIntensity > 0.01) {
        // Shader LOD: full 3D ray-box interior parallax on foreground/midground (< 62m), lightweight gradient beyond
        if (camDist < 62.0) {
          vec3 worldUp = vec3(0.0, 1.0, 0.0);
          vec3 T = normalize(cross(worldUp, N));
          vec3 B = cross(N, T);
          vec3 inRay = -V;
          vec3 localRay = vec3(dot(inRay, T), dot(inRay, B), dot(inRay, N));
          vec2 paneUv = clamp((cellUv - vec2(0.095, 0.22)) / vec2(0.81, 0.72), 0.0, 1.0);
          interior = sampleInteriorRoom(paneUv, localRay, cellId, litIntensity, lampCol);
        } else {
          interior = lampCol * litIntensity * (0.42 + 0.35 * cellUv.y);
        }
      }

      vec3 glassCol = (glassRefl * (1.0 - occupied * 0.22) + interior) * (0.76 + 0.24 * bezelShadow);
      col = mix(glassCol, frameCol, frameMask);

      // Restrained architectural crown accent strip only on select skyscrapers (~18%) to avoid excessive neon
      float hasCrownStrip = step(0.82, vSeed) * (isAccentTier ? 1.0 : 0.0) * smoothstep(0.84, 0.97, vUv.y);
      vec3 stripCol = fract(vSeed * 11.3) > 0.45 ? vec3(0.32, 0.94, 1.24) : vec3(1.18, 0.50, 0.26);
      col += stripCol * hasCrownStrip * 0.62;
    }

    // Height-based exponential atmospheric perspective blending smoothly into deep-blue / magenta / warm orange BR2049 dusk haze
    float dist = length(cameraPosition - vWorldPos);
    float heightFactor = exp(-max(vWorldPos.y + 4.0, 0.0) * 0.036);
    float fogAmount = 1.0 - exp(-pow(dist * uFogDensity * (0.76 + 0.56 * heightFactor), 2.0));
    vec3 upperFogTint = mix(uFogColor, vec3(0.052, 0.056, 0.148), 0.64 * (1.0 - uStorm * 0.72));
    vec3 midFogTint = mix(uFogColor, vec3(0.165, 0.072, 0.155), 0.54 * (1.0 - uStorm * 0.76));
    vec3 horizFogTint = mix(uFogColor, vec3(0.245, 0.098, 0.088), 0.50 * (1.0 - uStorm * 0.8));
    vec3 aerialColor = mix(horizFogTint, midFogTint, smoothstep(0.0, 0.55, 1.0 - heightFactor));
    aerialColor = mix(aerialColor, upperFogTint, smoothstep(0.45, 1.0, 1.0 - heightFactor));
    col = mix(col, aerialColor, clamp(fogAmount, 0.0, 0.96));

    gl_FragColor = vec4(col, 1.0);
  }
`

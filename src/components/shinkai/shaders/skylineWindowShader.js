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

  // Pick a distinct cyberpunk neon accent color per building so adjacent towers contrast richly
  vec3 pickBuildingNeon(float seed) {
    float r = fract(seed * 7.31);
    if (r < 0.24) return vec3(0.0, 0.90, 1.0);       // Electric cyan (#00E5FF)
    if (r < 0.44) return vec3(0.09, 0.47, 1.0);      // Neon blue (#1677FF)
    if (r < 0.66) return vec3(1.0, 0.13, 0.78);      // Hot magenta (#FF20C8)
    if (r < 0.82) return vec3(0.55, 0.21, 1.0);      // Deep violet (#8B35FF)
    return vec3(1.0, 0.46, 0.18);                    // Warm orange (#FF762E)
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float isRoof = step(0.68, N.y);

    // Motivated cool blue-violet moonlight key + fiery sunset horizon rim (aligned with ShinkaiScene)
    vec3 moonDir = normalize(vec3(-0.66, 0.56, -0.44));
    vec3 rimDir = normalize(vec3(0.10, 0.14, -1.0));
    float ndlMoon = max(dot(N, moonDir), 0.0);
    float ndlRim = max(dot(N, rimDir), 0.0) * (1.0 - uStorm * 0.72);
    float fresnel = pow(1.0 - max(dot(V, N), 0.0), 3.6);

    vec3 bldgNeon = pickBuildingNeon(vSeed);
    vec3 neighborNeon = pickBuildingNeon(vSeed + 0.37);

    // Restrained dark reflective sky & neon sheen across dark obsidian glass facades
    vec3 reflDir = reflect(-V, N);
    float rH = clamp(reflDir.y * 0.85 + 0.26, 0.0, 1.0);
    vec3 skyHorizon = mix(vec3(0.42, 0.14, 0.06), vec3(0.05, 0.05, 0.10), uStorm * 0.84 + uDrizzle * 0.34);
    vec3 skyMidRefl = mix(vec3(0.16, 0.05, 0.16), vec3(0.02, 0.02, 0.05), uStorm * 0.82);
    vec3 skyZenith = mix(vec3(0.022, 0.024, 0.088), vec3(0.008, 0.010, 0.032), uStorm * 0.82);
    vec3 envRefl = mix(skyHorizon, skyMidRefl, smoothstep(0.0, 0.34, rH));
    envRefl = mix(envRefl, skyZenith, smoothstep(0.32, 0.72, rH));
    float sideNeonBias = smoothstep(-0.8, 0.8, reflDir.x);
    envRefl += mix(vec3(0.62, 0.08, 0.48), vec3(0.0, 0.48, 0.68), sideNeonBias) * smoothstep(0.48, 0.0, rH) * 0.12;
    envRefl += vec3(0.45, 0.52, 0.95) * uLightning * 0.75;

    float twinkleSeed = hash21(floor(vec2(reflDir.x * 22.0, reflDir.y * 34.0)) + floor(vSeed * 29.0));
    envRefl += mix(vec3(0.85, 0.14, 0.68), vec3(0.0, 0.78, 0.95), fract(twinkleSeed * 7.7))
             * step(0.88, twinkleSeed) * 0.14;

    // Grounded neon street-canyon upward bounce confined to the lower quarter of towers
    float normH = clamp(vLocalPos.y, 0.0, 1.0);
    float streetBounce = exp(-normH * 4.5) * (0.55 + 0.45 * max(-N.y * 0.35 + 0.65, 0.0));
    float sidePos = smoothstep(-28.0, 28.0, vWorldPos.x);
    vec3 streetCanyonLeft = vec3(0.76, 0.10, 0.56);
    vec3 streetCanyonMid = vec3(0.34, 0.12, 0.66);
    vec3 streetCanyonRight = vec3(0.0, 0.56, 0.78);
    vec3 streetGlowCol = mix(streetCanyonLeft, streetCanyonMid, smoothstep(0.0, 0.52, sidePos));
    streetGlowCol = mix(streetGlowCol, streetCanyonRight, smoothstep(0.45, 1.0, sidePos));
    streetGlowCol = mix(streetGlowCol, bldgNeon, 0.28);
    streetGlowCol = mix(streetGlowCol, vec3(0.24, 0.36, 0.75), uStorm * 0.52);

    float worldU = vUv.x * max(vTierHeight.x, vTierHeight.z);
    float worldV = vUv.y * vTierHeight.y;
    vec2 gridUv = vec2(worldU * 0.92, worldV * 1.18);
    vec2 cellId = floor(gridUv);
    vec2 cellUv = fract(gridUv);

    // Thin razor-sharp vertical glowing neon architectural corner strips
    float uSpan = max(vTierHeight.x, vTierHeight.z);
    float edgeU = min(worldU, max(uSpan - worldU, 0.0));
    float edgeMaskA = 1.0 - smoothstep(0.02, 0.11, edgeU);
    float cornerFactor = smoothstep(0.43, 0.498, abs(vLocalPos.x)) * smoothstep(0.38, 0.495, abs(vLocalPos.z));
    float hasCornerStrip = step(0.44, vSeed) * (1.0 - isRoof);
    float stripActive = max(edgeMaskA * 0.55, cornerFactor) * step(0.10, normH) * step(normH, 0.985) * hasCornerStrip;

    // Selective razor-thin horizontal setback / crown LED bands
    float beltBand = step(0.985, fract(normH * 4.0 + vSeed * 0.5)) * step(0.68, vSeed) * (1.0 - isRoof);
    float neonHaloFalloff = (exp(-max(edgeU, 0.0) * 3.0) * 0.22 + beltBand * 0.12) * hasCornerStrip;

    vec3 col = vec3(0.0);

    if (isRoof > 0.5) {
      float grit = hash21(floor(vUv * 28.0) + floor(vSeed * 53.0)) * 0.05;
      vec3 roofBase = vec3(0.018, 0.020, 0.038) + grit * 0.10;
      col = roofBase * (0.72 + ndlMoon * vec3(0.48, 0.68, 1.05) * 1.1);
      col += bldgNeon * 0.04;
    } else if (vPartType > 1.5 && vPartType < 2.5) {
      float louver = 0.45 + 0.55 * step(0.42, fract(worldV * 7.5));
      float vertFin = step(0.92, fract(worldU * 0.6));
      vec3 louverCol = vec3(0.014, 0.018, 0.034) * louver + vec3(0.022, 0.028, 0.048) * vertFin;
      col = louverCol * (0.68 + ndlMoon * vec3(0.46, 0.66, 1.05) * 1.15 + ndlRim * vec3(1.0, 0.44, 0.18) * 0.65);
      col += streetGlowCol * streetBounce * 0.10;
      float mechLed = smoothstep(0.48, 0.42, abs(fract(worldV * 1.2) - 0.5)) * step(0.68, fract(vSeed * 3.7));
      col += bldgNeon * mechLed * 0.65;
    } else if (vPartType > 0.5 && vPartType < 1.5) {
      // Dark gritty brutalist concrete & brushed steel catching localized neon rim bounce
      float grain = hash21(floor(vec2(worldU * 6.0, worldV * 6.0)) + floor(vSeed * 17.0));
      float macroWear = hash21(floor(vec2(worldU * 0.8, worldV * 0.4)) + floor(vSeed * 31.0));
      float streakCol = hash21(vec2(floor(worldU * 2.8), floor(vSeed * 43.0)));
      float rainStreak = smoothstep(0.68, 0.94, streakCol) * (1.0 - fract(worldV * 0.52));
      float panelSeam = step(0.95, fract(worldU * 0.48)) + step(0.94, fract(worldV * 0.52));

      vec3 concreteTone = mix(vec3(0.022, 0.026, 0.046), vec3(0.036, 0.038, 0.062), fract(vSeed * 5.3));
      vec3 rustTint = vec3(0.056, 0.028, 0.028);
      vec3 baseTone = mix(concreteTone, rustTint, rainStreak * step(0.75, macroWear) * 0.38);
      baseTone *= (0.86 + grain * 0.24 - rainStreak * 0.18) * (1.0 - clamp(panelSeam, 0.0, 1.0) * 0.38);

      float isLobby = step(vLocalPos.y, 0.06) * step(0.32, fract(worldU * 0.55)) * step(0.26, fract(worldV * 1.1)) * step(0.42, vSeed);
      vec3 litMetal = baseTone * (0.58 + ndlMoon * vec3(0.52, 0.72, 1.15) * 1.2 + ndlRim * vec3(1.0, 0.46, 0.20) * 0.75);
      litMetal += envRefl * (0.05 + fresnel * 0.16);
      // Localized neon edge bounce onto adjacent concrete without washing out walls
      litMetal += bldgNeon * neonHaloFalloff * 0.34;
      litMetal += neighborNeon * (0.02 + max(N.x, 0.0) * 0.05);
      litMetal += mix(vec3(1.0, 0.56, 0.24), bldgNeon, 0.45) * isLobby * 0.45;
      litMetal += streetGlowCol * streetBounce * 0.18;
      col = litMetal;
    } else {
      bool isAccentTier = vPartType > 2.5;
      float camDist = length(cameraPosition - vWorldPos);

      float vMullion = step(cellUv.x, 0.095) + step(0.905, cellUv.x);
      float hSpandrel = step(cellUv.y, 0.22) + step(0.94, cellUv.y);
      float isHeavyCol = step(3.0, mod(cellId.x, 4.0)) * step(cellUv.x, 0.16);
      float frameMask = clamp(vMullion + hSpandrel + isHeavyCol, 0.0, 1.0);
      float bezelShadow = smoothstep(0.095, 0.135, cellUv.x) * smoothstep(0.905, 0.865, cellUv.x)
                        * smoothstep(0.22, 0.265, cellUv.y) * smoothstep(0.94, 0.895, cellUv.y);

      float colTone = 0.022 + 0.014 * fract(vSeed * 9.7);
      vec3 frameBase = vec3(colTone, colTone * 1.08, colTone * 1.48);
      vec3 frameCol = frameBase * (0.62 + ndlMoon * vec3(0.52, 0.72, 1.15) * 1.2 + ndlRim * vec3(1.0, 0.46, 0.20) * 0.72);
      frameCol += envRefl * 0.06;
      frameCol += bldgNeon * neonHaloFalloff * 0.28;
      frameCol += streetGlowCol * streetBounce * 0.14;

      // Dark wet obsidian skyscraper curtain-wall glass
      vec3 glassTint = mix(vec3(0.010, 0.020, 0.048), vec3(0.014, 0.014, 0.042), fract(vSeed * 3.1));
      float specMoon = ggxSpec(N, V, moonDir, 0.11);
      float specRim = ggxSpec(N, V, rimDir, 0.16) * (1.0 - uStorm * 0.72);
      float glassFresnel = 0.14 + 0.80 * fresnel;
      vec3 glassRefl = glassTint * 0.42 + envRefl * (0.58 + 0.46 * glassFresnel)
                     + vec3(0.54, 0.74, 1.12) * specMoon * 0.48
                     + vec3(1.0, 0.48, 0.20) * specRim * 0.36;
      glassRefl += streetGlowCol * streetBounce * 0.12;

      // High-contrast selective room illumination (~40% lit, dark unlit panes preserve sleek skyscraper realism)
      float floorBand = hash21(vec2(cellId.y, floor(vSeed * 97.0)));
      float suiteGroup = floor(cellId.x / 3.0);
      float suiteRnd = hash21(vec2(suiteGroup, cellId.y * 1.37 + floor(vSeed * 61.0)));
      float bayRnd = hash21(cellId + floor(vSeed * 31.0));

      float floorActive = smoothstep(0.28, 0.52, floorBand);
      float suiteActive = step(0.46 - floorActive * 0.20, suiteRnd);
      float bayActive = step(0.24, bayRnd);
      float occupied = floorActive * suiteActive * bayActive;
      if (isAccentTier) {
        occupied = max(occupied, 0.56 * step(0.38, suiteRnd));
      }

      float switchOff = step(0.955, bayRnd) * step(0.75, sin(uTime * 0.65 + bayRnd * 48.0));
      occupied *= (1.0 - switchOff * 0.70);

      // Pinpoint vibrant neon window colors: cyan, magenta, blue, violet + warm amber tungsten
      float tempRoll = clamp(hash21(vec2(suiteGroup, cellId.y + 4.9)) + (vColorTemp - 0.5) * 0.78, 0.0, 1.0);
      vec3 lampCol;
      if (tempRoll < 0.26) {
        lampCol = vec3(0.0, 0.92, 1.15);      // Electric cyan
      } else if (tempRoll < 0.40) {
        lampCol = vec3(1.05, 0.14, 0.80);     // Hot magenta
      } else if (tempRoll < 0.50) {
        lampCol = vec3(0.58, 0.22, 1.12);     // Deep violet
      } else if (tempRoll < 0.62) {
        lampCol = vec3(0.14, 0.54, 1.15);     // Neon blue
      } else if (tempRoll < 0.84) {
        lampCol = vec3(1.08, 0.62, 0.28);     // Warm amber tungsten
      } else {
        lampCol = vec3(0.84, 0.94, 1.12);     // Crisp office white
      }
      lampCol = mix(lampCol, bldgNeon * 1.15, 0.18);

      float peakCluster = step(0.84, suiteRnd) * step(0.72, floorBand);
      float litIntensity = occupied * (0.42 + 0.58 * bayRnd + peakCluster * 0.65);

      vec3 interior = vec3(0.0);
      if (litIntensity > 0.01) {
        if (camDist < 68.0) {
          vec3 worldUp = vec3(0.0, 1.0, 0.0);
          vec3 T = normalize(cross(worldUp, N));
          vec3 B = cross(N, T);
          vec3 inRay = -V;
          vec3 localRay = vec3(dot(inRay, T), dot(inRay, B), dot(inRay, N));
          vec2 paneUv = clamp((cellUv - vec2(0.095, 0.22)) / vec2(0.81, 0.72), 0.0, 1.0);
          interior = sampleInteriorRoom(paneUv, localRay, cellId, litIntensity, lampCol);
        } else {
          interior = lampCol * litIntensity * (0.50 + 0.42 * cellUv.y);
        }
      }

      vec3 glassCol = (glassRefl * (1.0 - occupied * 0.22) + interior) * (0.76 + 0.24 * bezelShadow);
      col = mix(glassCol, frameCol, frameMask);

      // Crisp crown neon bar along top edge of select buildings
      float hasCrownStrip = step(0.60, vSeed) * (isAccentTier ? 0.9 : 0.6) * smoothstep(0.955, 0.992, vUv.y);
      col += bldgNeon * hasCrownStrip * 0.72;
    }

    // Crisp light-emitting vertical corner LED strips + thin horizontal architectural accents
    if (stripActive > 0.01) {
      float pulse = 0.90 + 0.10 * sin(uTime * 1.2 + vSeed * 18.0);
      col += bldgNeon * stripActive * 1.32 * pulse;
    }
    if (beltBand > 0.5) {
      col += bldgNeon * 0.48;
    }

    // Rich dark purple-indigo & warm sunset aerial perspective (never washes out contrast!)
    float dist = length(cameraPosition - vWorldPos);
    float heightFactor = exp(-max(vWorldPos.y + 4.0, 0.0) * 0.036);
    float fd = dist * uFogDensity * (0.72 + 0.48 * heightFactor);
    float fogAmount = 1.0 - exp(-(fd * fd));
    vec3 upperFogTint = mix(uFogColor, vec3(0.048, 0.026, 0.125), 0.62 * (1.0 - uStorm * 0.72));
    vec3 midFogTint = mix(uFogColor, vec3(0.145, 0.046, 0.165), 0.54 * (1.0 - uStorm * 0.76));
    vec3 horizFogTint = mix(uFogColor, vec3(0.24, 0.082, 0.105), 0.48 * (1.0 - uStorm * 0.8));
    midFogTint = mix(midFogTint, vec3(0.04, 0.13, 0.24), smoothstep(10.0, 48.0, vWorldPos.x) * 0.36);
    vec3 aerialColor = mix(horizFogTint, midFogTint, smoothstep(0.0, 0.55, 1.0 - heightFactor));
    aerialColor = mix(aerialColor, upperFogTint, smoothstep(0.45, 1.0, 1.0 - heightFactor));
    col = mix(col, aerialColor, clamp(fogAmount * 0.84, 0.0, 0.88));

    gl_FragColor = vec4(col, 1.0);
  }
`

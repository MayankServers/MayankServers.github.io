import * as THREE from 'three'

/**
 * Modular procedural architectural skyscraper geometry builder.
 *
 * Every generated archetype is normalized to:
 *   - footprint width/depth roughly [-0.5, 0.5] in X/Z
 *   - height [0, 1] in Y (bottom at y = 0, top parapet/crown at y = 1.0)
 *
 * Each vertex carries custom attributes consumed by skylineWindowShader:
 *   - aPartType: 0 = curtain-wall glass shaft, 1 = concrete/aluminum podium/column/parapet,
 *                2 = recessed mechanical louver floor, 3 = skybridge / glass crown accent
 *   - aLocalSize: (width, height) of the sub-box face in normalized tower units so
 *                 horizontal floors & vertical mullions stay crisp and undistorted across tiers.
 */

function pushQuad(arrays, p0, p1, p2, p3, normal, uLen, vLen, partType) {
  // Two triangles: (0,1,2) and (0,2,3)
  const verts = [p0, p1, p2, p0, p2, p3]
  const uvs = [
    [0, 0],
    [uLen, 0],
    [uLen, vLen],
    [0, 0],
    [uLen, vLen],
    [0, vLen],
  ]
  for (let i = 0; i < 6; i += 1) {
    arrays.positions.push(verts[i][0], verts[i][1], verts[i][2])
    arrays.normals.push(normal[0], normal[1], normal[2])
    arrays.uvs.push(uvs[i][0], uvs[i][1])
    arrays.partTypes.push(partType)
  }
}

/**
 * Add an axis-aligned architectural box block centered at (cx, cy, cz) with size (w, h, d).
 * Side faces receive partType; top roof cap receives capPartType (defaults to 1 = concrete/membrane).
 */
function addBox(arrays, cx, cy, cz, w, h, d, partType = 0, capPartType = 1) {
  const x0 = cx - w * 0.5
  const x1 = cx + w * 0.5
  const y0 = cy - h * 0.5
  const y1 = cy + h * 0.5
  const z0 = cz - d * 0.5
  const z1 = cz + d * 0.5

  // +Z front
  pushQuad(arrays, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], w, h, partType)
  // -Z back
  pushQuad(arrays, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], w, h, partType)
  // +X right
  pushQuad(arrays, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], d, h, partType)
  // -X left
  pushQuad(arrays, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], d, h, partType)
  // +Y roof cap
  pushQuad(arrays, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], w, d, capPartType)
}

/**
 * Add an octagonal / chamfered-corner prism between y0 and y1.
 */
function addChamferedPrism(arrays, cx, y0, y1, cz, w, d, chamfer, partType = 0, capPartType = 1) {
  const hx = w * 0.5
  const hz = d * 0.5
  const c = Math.min(chamfer, hx * 0.48, hz * 0.48)

  // Counter-clockwise footprint viewed from +Y
  const ring = [
    [cx - hx + c, cz + hz],
    [cx + hx - c, cz + hz],
    [cx + hx, cz + hz - c],
    [cx + hx, cz - hz + c],
    [cx + hx - c, cz - hz],
    [cx - hx + c, cz - hz],
    [cx - hx, cz - hz + c],
    [cx - hx, cz + hz - c],
  ]

  const h = y1 - y0
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const segLen = Math.hypot(dx, dz)
    // Outward normal for CCW ring in XZ (y up)
    const nx = -dz / segLen
    const nz = dx / segLen
    pushQuad(arrays, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [nx, 0, nz], segLen, h, partType)
  }

  // Fan triangulation for top cap
  const cy = y1
  for (let i = 1; i < ring.length - 1; i += 1) {
    const p0 = ring[0]
    const p1 = ring[i]
    const p2 = ring[i + 1]
    arrays.positions.push(p0[0], cy, p0[1], p1[0], cy, p1[1], p2[0], cy, p2[1])
    arrays.normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0)
    arrays.uvs.push(p0[0] - cx, p0[1] - cz, p1[0] - cx, p1[1] - cz, p2[0] - cx, p2[1] - cz)
    arrays.partTypes.push(capPartType, capPartType, capPartType)
  }
}

/**
 * Add a hollow parapet rim around a rectangular rooftop (creates realistic silhouetted crown edge).
 */
function addParapet(arrays, cx, yBase, cz, w, d, height = 0.028, thick = 0.045) {
  const cy = yBase + height * 0.5
  addBox(arrays, cx, cy, cz + d * 0.5 - thick * 0.5, w, height, thick, 1, 1)
  addBox(arrays, cx, cy, cz - d * 0.5 + thick * 0.5, w, height, thick, 1, 1)
  addBox(arrays, cx + w * 0.5 - thick * 0.5, cy, cz, thick, height, d - thick * 2, 1, 1)
  addBox(arrays, cx - w * 0.5 + thick * 0.5, cy, cz, thick, height, d - thick * 2, 1, 1)
}

function finalizeArchetype(arrays, roofSpots, spireSpots, helipadSpots) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arrays.positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(arrays.uvs, 2))
  geo.setAttribute('aPartType', new THREE.Float32BufferAttribute(arrays.partTypes, 1))
  geo.computeBoundingSphere()
  return {
    geometry: geo,
    roofSpots,     // local [x, y, z, maxScale] suitable for HVAC / water tank / dishes
    spireSpots,    // local [x, y, z] peak anchors for tall spire antennas & red beacons
    helipadSpots,  // local [x, y, z, radius] flat deck anchors for helipads
  }
}

function createArrays() {
  return { positions: [], normals: [], uvs: [], partTypes: [] }
}

/**
 * Archetype 0: Multi-Tiered Setback Skyscraper
 * Wide stone podium -> main curtain-wall shaft -> recessed mech floor ->
 * mid setback shaft -> upper mech band -> slender crown -> stepped parapet & penthouse.
 */
function buildSetbackTower() {
  const a = createArrays()
  // Podium base (0 .. 0.14)
  addBox(a, 0, 0.07, 0, 1.0, 0.14, 1.0, 1, 1)
  addBox(a, 0, 0.145, 0, 1.03, 0.014, 1.03, 1, 1) // podium cornice

  // Main shaft (0.14 .. 0.52)
  addBox(a, 0, 0.33, 0, 0.86, 0.38, 0.84, 0, 1)
  // Corner structural pilasters protruding slightly for sharp dusk rim highlights
  ;[[-0.43, -0.42], [0.43, -0.42], [-0.43, 0.42], [0.43, 0.42]].forEach(([px, pz]) => {
    addBox(a, px, 0.33, pz, 0.07, 0.39, 0.07, 1, 1)
  })

  // Recessed mechanical louver floor (0.52 .. 0.57)
  addBox(a, 0, 0.545, 0, 0.78, 0.05, 0.76, 2, 1)

  // Mid setback shaft (0.57 .. 0.82)
  addBox(a, 0, 0.695, 0, 0.72, 0.25, 0.70, 0, 1)
  addParapet(a, 0, 0.52, 0, 0.86, 0.84, 0.022, 0.035) // setback terrace ledge

  // Upper mechanical collar (0.82 .. 0.86)
  addBox(a, 0, 0.84, 0, 0.62, 0.04, 0.60, 2, 1)

  // Crown tier (0.86 .. 0.96) + stepped parapet (0.96 .. 0.995) + penthouse cap
  addBox(a, 0, 0.91, 0, 0.54, 0.10, 0.52, 3, 1)
  addParapet(a, 0, 0.96, 0, 0.56, 0.54, 0.032, 0.04)
  addBox(a, 0, 0.985, 0, 0.26, 0.03, 0.26, 1, 1)

  return finalizeArchetype(
    a,
    [[0.18, 0.82, -0.18, 0.14], [-0.18, 0.82, 0.18, 0.14], [0.0, 1.0, 0.0, 0.16]],
    [[0, 1.0, 0]],
    [[0, 0.963, 0, 0.22]]
  )
}

/**
 * Archetype 1: Chamfered-Corner Glass High-Rise
 * Octagonal curtain-wall massing with horizontal belt mechanical floors & sloped crown cap.
 */
function buildChamferedHighRise() {
  const a = createArrays()
  // Wide brutalist podium
  addChamferedPrism(a, 0, 0.0, 0.13, 0, 0.98, 0.96, 0.18, 1, 1)
  // Lower octagonal glass shaft
  addChamferedPrism(a, 0, 0.13, 0.44, 0, 0.84, 0.82, 0.18, 0, 1)
  // Belt mechanical louver floor
  addChamferedPrism(a, 0, 0.44, 0.49, 0, 0.78, 0.76, 0.17, 2, 1)
  // Mid glass shaft
  addChamferedPrism(a, 0, 0.49, 0.78, 0, 0.74, 0.72, 0.18, 0, 1)
  // Upper mechanical collar
  addChamferedPrism(a, 0, 0.78, 0.825, 0, 0.66, 0.64, 0.16, 2, 1)
  // Crown glass tier
  addChamferedPrism(a, 0, 0.825, 0.955, 0, 0.60, 0.58, 0.16, 3, 1)
  // Architectural parapet ring & core cap
  addChamferedPrism(a, 0, 0.955, 0.985, 0, 0.62, 0.60, 0.16, 1, 1)
  addBox(a, 0, 0.992, 0, 0.28, 0.025, 0.28, 1, 1)
  // Vertical fin spine on facade edge for dramatic moonlight catch
  addBox(a, 0, 0.56, 0.39, 0.06, 0.82, 0.05, 1, 1)
  addBox(a, 0, 0.56, -0.39, 0.06, 0.82, 0.05, 1, 1)

  return finalizeArchetype(
    a,
    [[0.16, 0.985, 0.12, 0.13], [-0.16, 0.985, -0.12, 0.13]],
    [[0, 1.005, 0]],
    [[0, 0.988, 0, 0.24]]
  )
}

/**
 * Archetype 2: Asymmetric L-Shaped Brutalist / Modern Complex
 * Breaks up uniform tower grids with stepped dual wings sharing a podium terrace.
 */
function buildLShapedComplex() {
  const a = createArrays()
  // Podium base (0 .. 0.14)
  addBox(a, 0, 0.07, 0, 1.02, 0.14, 1.0, 1, 1)

  // Tall rear-left main wing
  addBox(a, -0.16, 0.44, -0.14, 0.56, 0.60, 0.56, 0, 1)
  addBox(a, -0.16, 0.76, -0.14, 0.50, 0.05, 0.50, 2, 1)
  addBox(a, -0.16, 0.87, -0.14, 0.46, 0.17, 0.46, 0, 1)
  addParapet(a, -0.16, 0.955, -0.14, 0.48, 0.48, 0.03, 0.038)

  // Lower projecting front-right wing creating L-footprint
  addBox(a, 0.22, 0.34, 0.18, 0.46, 0.40, 0.50, 0, 1)
  addBox(a, 0.22, 0.56, 0.18, 0.40, 0.04, 0.44, 2, 1)
  addParapet(a, 0.22, 0.58, 0.18, 0.46, 0.50, 0.028, 0.036)

  // Concrete elevator core shear wall bridging the corner
  addBox(a, -0.44, 0.48, -0.14, 0.07, 0.78, 0.26, 1, 1)
  addBox(a, -0.16, 0.985, -0.14, 0.24, 0.03, 0.22, 1, 1)

  return finalizeArchetype(
    a,
    [[0.22, 0.58, 0.18, 0.17], [-0.16, 1.0, -0.14, 0.14]],
    [[-0.16, 1.0, -0.14]],
    [[0.22, 0.584, 0.18, 0.18], [-0.16, 0.96, -0.14, 0.18]]
  )
}

/**
 * Archetype 3: Twin Towers Linked by Elevated Glass Skybridge
 * Shared podium deck, dual staggered shafts, mid-air truss skybridge, twin crown parapets.
 */
function buildTwinSkybridgeTowers() {
  const a = createArrays()
  // Wide shared podium deck (0 .. 0.15)
  addBox(a, 0, 0.075, 0, 1.08, 0.15, 0.72, 1, 1)

  // Left tower (slightly taller)
  addBox(a, -0.28, 0.53, 0, 0.38, 0.76, 0.54, 0, 1)
  addBox(a, -0.28, 0.93, 0, 0.33, 0.04, 0.48, 2, 1)
  addBox(a, -0.28, 0.97, 0, 0.36, 0.04, 0.50, 3, 1)
  addParapet(a, -0.28, 0.99, 0, 0.38, 0.52, 0.025, 0.03)

  // Right tower (slightly shorter for organic silhouette)
  addBox(a, 0.28, 0.48, 0, 0.38, 0.66, 0.54, 0, 1)
  addBox(a, 0.28, 0.83, 0, 0.33, 0.04, 0.48, 2, 1)
  addParapet(a, 0.28, 0.85, 0, 0.38, 0.52, 0.028, 0.03)

  // Elevated glazed skybridge connecting both towers around 58% height
  addBox(a, 0, 0.56, 0, 0.26, 0.068, 0.28, 3, 1)
  // Steel structural truss chords top & bottom of skybridge
  addBox(a, 0, 0.522, 0, 0.28, 0.016, 0.30, 1, 1)
  addBox(a, 0, 0.598, 0, 0.28, 0.016, 0.30, 1, 1)

  return finalizeArchetype(
    a,
    [[-0.28, 0.99, 0, 0.13], [0.28, 0.85, 0, 0.13]],
    [[-0.28, 0.995, 0], [0.28, 0.855, 0]],
    [[0.28, 0.854, 0, 0.16]]
  )
}

/**
 * Archetype 4: Brutalist Industrial Megastructure / Cooling Arcology
 * External steel exo-columns, cantilevered maintenance balcony terraces,
 * vertical industrial pipe risers, recessed louver bays, and twin exhaust stacks.
 */
function buildIndustrialArcology() {
  const a = createArrays()
  // Heavy flared industrial base podium
  addBox(a, 0, 0.09, 0, 1.06, 0.18, 1.02, 1, 1)
  // Main concrete core shaft
  addBox(a, 0, 0.44, 0, 0.78, 0.56, 0.78, 0, 1)
  // Dual recessed mechanical louver cooling bands
  addBox(a, 0, 0.34, 0, 0.82, 0.055, 0.82, 2, 1)
  addBox(a, 0, 0.64, 0, 0.76, 0.06, 0.76, 2, 1)
  // Cantilevered steel balconies / maintenance platforms wrapping the shaft
  ;[0.26, 0.50, 0.74].forEach((by) => {
    addBox(a, 0, by, 0, 0.96, 0.022, 0.94, 1, 1)
  })
  // External structural exo-frame corner columns
  ;[[-0.44, -0.42], [0.44, -0.42], [-0.44, 0.42], [0.44, 0.42]].forEach(([px, pz]) => {
    addBox(a, px, 0.44, pz, 0.065, 0.72, 0.065, 1, 1)
  })
  // Twin vertical industrial conduit / exhaust pipe risers
  addBox(a, 0.46, 0.48, 0.06, 0.06, 0.84, 0.06, 1, 1)
  addBox(a, -0.46, 0.45, -0.08, 0.055, 0.76, 0.055, 1, 1)
  // Upper stepped crown gantry + heavy parapet
  addBox(a, 0, 0.83, 0, 0.62, 0.22, 0.60, 0, 1)
  addParapet(a, 0, 0.94, 0, 0.64, 0.62, 0.036, 0.045)
  addBox(a, -0.14, 0.99, 0, 0.16, 0.08, 0.16, 2, 1)
  addBox(a, 0.14, 0.985, 0.08, 0.14, 0.07, 0.14, 1, 1)

  return finalizeArchetype(
    a,
    [[0.14, 1.02, 0.08, 0.14], [-0.14, 1.03, 0, 0.12]],
    [[0, 1.01, -0.18], [-0.14, 1.03, 0]],
    [[0.18, 0.945, -0.14, 0.16]]
  )
}

export function createSkylineArchetypes() {
  return [
    buildSetbackTower(),
    buildChamferedHighRise(),
    buildLShapedComplex(),
    buildTwinSkybridgeTowers(),
    buildIndustrialArcology(),
  ]
}

export function disposeSkylineArchetypes(archetypes) {
  archetypes.forEach((arch) => arch?.geometry?.dispose())
}

import * as THREE from 'three'

/**
 * 3-Tier LOD procedural architectural skyscraper builder for a dense
 * Cyberpunk 2077 / Ghost in the Shell megacity.
 *
 * Normalized coordinate space per tower:
 *   - footprint roughly [-0.5, 0.5] in X/Z
 *   - height [0, 1] in Y (bottom at y = 0, crown at y = 1.0)
 *
 * Vertex attribute `aPartType`:
 *   0 = curtain-wall glass shaft (interior parallax + vertical mullions + frames)
 *   1 = weathered concrete / brushed aluminum columns, podiums, balconies, parapets, pipes
 *   2 = recessed dark mechanical louver floor / ventilation bays
 *   3 = subtle architectural skybridge / crown glazing
 */

function pushQuad(arrays, p0, p1, p2, p3, normal, uLen, vLen, partType) {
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

function addBox(arrays, cx, cy, cz, w, h, d, partType = 0, capPartType = 1) {
  const x0 = cx - w * 0.5
  const x1 = cx + w * 0.5
  const y0 = cy - h * 0.5
  const y1 = cy + h * 0.5
  const z0 = cz - d * 0.5
  const z1 = cz + d * 0.5

  pushQuad(arrays, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], w, h, partType)
  pushQuad(arrays, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], w, h, partType)
  pushQuad(arrays, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], d, h, partType)
  pushQuad(arrays, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], d, h, partType)
  pushQuad(arrays, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], w, d, capPartType)
}

/**
 * Add a tapered frustum-like trapezoidal box (wider base, narrower top) for brutalist buttresses & ziggurats.
 */
function addTaperedBox(arrays, cx, y0, y1, cz, w0, d0, w1, d1, partType = 1, capPartType = 1) {
  const h = y1 - y0
  const b = [
    [cx - w0 * 0.5, y0, cz + d0 * 0.5],
    [cx + w0 * 0.5, y0, cz + d0 * 0.5],
    [cx + w0 * 0.5, y0, cz - d0 * 0.5],
    [cx - w0 * 0.5, y0, cz - d0 * 0.5],
  ]
  const t = [
    [cx - w1 * 0.5, y1, cz + d1 * 0.5],
    [cx + w1 * 0.5, y1, cz + d1 * 0.5],
    [cx + w1 * 0.5, y1, cz - d1 * 0.5],
    [cx - w1 * 0.5, y1, cz - d1 * 0.5],
  ]
  const pushFace = (i0, i1, uLen) => {
    const e1 = new THREE.Vector3(...b[i1]).sub(new THREE.Vector3(...b[i0]))
    const e2 = new THREE.Vector3(...t[i0]).sub(new THREE.Vector3(...b[i0]))
    const n = new THREE.Vector3().crossVectors(e1, e2).normalize()
    pushQuad(arrays, b[i0], b[i1], t[i1], t[i0], [n.x, n.y, n.z], uLen, h, partType)
  }
  pushFace(0, 1, (w0 + w1) * 0.5)
  pushFace(1, 2, (d0 + d1) * 0.5)
  pushFace(2, 3, (w0 + w1) * 0.5)
  pushFace(3, 0, (d0 + d1) * 0.5)
  pushQuad(arrays, t[0], t[1], t[2], t[3], [0, 1, 0], w1, d1, capPartType)
}

function addChamferedPrism(arrays, cx, y0, y1, cz, w, d, chamfer, partType = 0, capPartType = 1) {
  const hx = w * 0.5
  const hz = d * 0.5
  const c = Math.min(chamfer, hx * 0.48, hz * 0.48)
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
    pushQuad(arrays, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-dz / segLen, 0, dx / segLen], segLen, h, partType)
  }
  for (let i = 1; i < ring.length - 1; i += 1) {
    const p0 = ring[0]
    const p1 = ring[i]
    const p2 = ring[i + 1]
    arrays.positions.push(p0[0], y1, p0[1], p1[0], y1, p1[1], p2[0], y1, p2[1])
    arrays.normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0)
    arrays.uvs.push(p0[0] - cx, p0[1] - cz, p1[0] - cx, p1[1] - cz, p2[0] - cx, p2[1] - cz)
    arrays.partTypes.push(capPartType, capPartType, capPartType)
  }
}

function addParapet(arrays, cx, yBase, cz, w, d, height = 0.028, thick = 0.042) {
  const cy = yBase + height * 0.5
  addBox(arrays, cx, cy, cz + d * 0.5 - thick * 0.5, w, height, thick, 1, 1)
  addBox(arrays, cx, cy, cz - d * 0.5 + thick * 0.5, w, height, thick, 1, 1)
  addBox(arrays, cx + w * 0.5 - thick * 0.5, cy, cz, thick, height, d - thick * 2, 1, 1)
  addBox(arrays, cx - w * 0.5 + thick * 0.5, cy, cz, thick, height, d - thick * 2, 1, 1)
}

function createArrays() {
  return { positions: [], normals: [], uvs: [], partTypes: [] }
}

function finalizeArchetype(arrays, roofSpots, spireSpots, helipadSpots, commSpots = []) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arrays.positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(arrays.uvs, 2))
  geo.setAttribute('aPartType', new THREE.Float32BufferAttribute(arrays.partTypes, 1))
  geo.computeBoundingSphere()
  return { geometry: geo, roofSpots, spireSpots, helipadSpots, commSpots }
}

// =============================================================================
// FOREGROUND HIGH-DETAIL ARCHETYPES (LOD 0 — closest behind rooftop)
// =============================================================================

/**
 * FG 0: Brutalist Residential/Industrial Megastructure
 * Deep cantilevered balconies, concrete shear fins, bolted exterior pipe stacks,
 * projecting maintenance platforms, recessed mechanical louver bands, rooftop penthouse.
 */
function buildFgMegastructure() {
  const a = createArrays()
  // Heavy podium + loading bay cornice
  addBox(a, 0, 0.08, 0, 1.04, 0.16, 1.02, 1, 1)
  addBox(a, 0, 0.165, 0, 1.08, 0.018, 1.06, 1, 1)

  // Main shaft
  addBox(a, 0, 0.48, 0, 0.84, 0.64, 0.82, 0, 1)

  // Deep projecting concrete balconies + parapet lips on alternating residential bands
  ;[0.26, 0.36, 0.46, 0.56, 0.66, 0.76].forEach((by) => {
    addBox(a, 0, by, 0.45, 0.76, 0.024, 0.10, 1, 1)
    addBox(a, 0, by + 0.022, 0.495, 0.76, 0.018, 0.016, 1, 1) // balcony guard rail
    addBox(a, 0, by, -0.45, 0.76, 0.024, 0.10, 1, 1)
  })

  // Recessed dark mechanical ventilation floors
  addBox(a, 0, 0.41, 0, 0.80, 0.048, 0.78, 2, 1)
  addBox(a, 0, 0.71, 0, 0.78, 0.048, 0.76, 2, 1)

  // Heavy external concrete shear buttress fins
  ;[[-0.43, -0.34], [0.43, -0.34], [-0.43, 0.34], [0.43, 0.34]].forEach(([px, pz]) => {
    addBox(a, px, 0.48, pz, 0.085, 0.72, 0.12, 1, 1)
  })

  // Exterior vertical industrial conduit / pipe risers & horizontal manifold clamps
  ;[0.465, 0.505].forEach((px) => {
    addBox(a, px, 0.46, 0.08, 0.026, 0.76, 0.026, 1, 1)
  })
  addBox(a, -0.465, 0.44, -0.10, 0.036, 0.72, 0.036, 1, 1)
  ;[0.30, 0.50, 0.70].forEach((cy) => {
    addBox(a, 0.48, cy, 0.08, 0.08, 0.018, 0.06, 1, 1)
  })

  // Cantilevered steel maintenance platform protruding on side
  addBox(a, 0.51, 0.62, -0.18, 0.22, 0.022, 0.32, 1, 1)
  addBox(a, 0.61, 0.65, -0.18, 0.016, 0.045, 0.32, 1, 1)

  // Upper setback crown + heavy parapet + rooftop equipment penthouse
  addBox(a, 0, 0.88, 0, 0.66, 0.18, 0.64, 0, 1)
  addParapet(a, 0, 0.96, 0, 0.68, 0.66, 0.036, 0.045)
  addBox(a, -0.12, 0.995, -0.1, 0.28, 0.06, 0.26, 2, 1)
  addBox(a, 0.18, 0.985, 0.14, 0.18, 0.04, 0.16, 1, 1)

  return finalizeArchetype(
    a,
    [[0.18, 1.005, 0.14, 0.13], [-0.14, 1.025, -0.1, 0.13]],
    [[-0.12, 1.025, -0.1]],
    [[0.16, 0.965, -0.16, 0.16]],
    [[0.14, 0.965, 0.16]]
  )
}

/**
 * FG 1: High-Detail Corporate Glass Skyscraper
 * Double-height sky lobbies, projecting aluminum sun-shade louvers, stepped chamfered crown,
 * rooftop maintenance catwalk & cooling tower bay.
 */
function buildFgGlassCorporate() {
  const a = createArrays()
  addChamferedPrism(a, 0, 0.0, 0.14, 0, 1.0, 0.96, 0.16, 1, 1)
  addChamferedPrism(a, 0, 0.14, 0.50, 0, 0.86, 0.84, 0.16, 0, 1)
  // Recessed sky-lobby / mech belt
  addChamferedPrism(a, 0, 0.50, 0.56, 0, 0.78, 0.76, 0.15, 2, 1)
  // Upper chamfered shaft
  addChamferedPrism(a, 0, 0.56, 0.84, 0, 0.72, 0.70, 0.16, 0, 1)
  // Horizontal aluminum sun-shade fins around upper tier
  ;[0.28, 0.40, 0.66, 0.76].forEach((fy) => {
    addChamferedPrism(a, 0, fy, fy + 0.016, 0, fy < 0.5 ? 0.90 : 0.77, fy < 0.5 ? 0.88 : 0.75, 0.16, 1, 1)
  })
  // Vertical brushed aluminum exo-mullion spines
  ;[[-0.42, 0], [0.42, 0], [0, 0.41], [0, -0.41]].forEach(([fx, fz]) => {
    addBox(a, fx, 0.48, fz, 0.045, 0.68, 0.045, 1, 1)
  })
  // Crown setback + angled glass fin
  addChamferedPrism(a, 0, 0.84, 0.95, 0, 0.56, 0.54, 0.14, 3, 1)
  addChamferedPrism(a, 0, 0.95, 0.985, 0, 0.58, 0.56, 0.14, 1, 1)
  addBox(a, 0, 1.01, -0.06, 0.24, 0.06, 0.22, 1, 1)

  return finalizeArchetype(
    a,
    [[0.16, 0.985, 0.12, 0.13], [-0.16, 0.985, -0.10, 0.13]],
    [[0, 1.04, -0.06]],
    [[0, 0.988, 0.06, 0.22]],
    [[0.14, 0.988, -0.14]]
  )
}

// =============================================================================
// MIDGROUND DETAILED ARCHETYPES (LOD 1 — 6 varied architectural silhouettes)
// =============================================================================

function buildSetbackTower() {
  const a = createArrays()
  addBox(a, 0, 0.07, 0, 1.0, 0.14, 1.0, 1, 1)
  addBox(a, 0, 0.145, 0, 1.03, 0.014, 1.03, 1, 1)
  addBox(a, 0, 0.33, 0, 0.86, 0.38, 0.84, 0, 1)
  ;[[-0.43, -0.42], [0.43, -0.42], [-0.43, 0.42], [0.43, 0.42]].forEach(([px, pz]) => {
    addBox(a, px, 0.33, pz, 0.07, 0.39, 0.07, 1, 1)
  })
  addBox(a, 0, 0.545, 0, 0.78, 0.05, 0.76, 2, 1)
  addBox(a, 0, 0.695, 0, 0.72, 0.25, 0.70, 0, 1)
  addParapet(a, 0, 0.52, 0, 0.86, 0.84, 0.022, 0.035)
  addBox(a, 0, 0.84, 0, 0.62, 0.04, 0.60, 2, 1)
  addBox(a, 0, 0.91, 0, 0.54, 0.10, 0.52, 3, 1)
  addParapet(a, 0, 0.96, 0, 0.56, 0.54, 0.032, 0.04)
  addBox(a, 0, 0.985, 0, 0.26, 0.03, 0.26, 1, 1)

  return finalizeArchetype(
    a,
    [[0.18, 0.82, -0.18, 0.14], [-0.18, 0.82, 0.18, 0.14]],
    [[0, 1.0, 0]],
    [[0, 0.963, 0, 0.22]],
    [[0.15, 0.963, -0.14]]
  )
}

function buildChamferedHighRise() {
  const a = createArrays()
  addChamferedPrism(a, 0, 0.0, 0.13, 0, 0.98, 0.96, 0.18, 1, 1)
  addChamferedPrism(a, 0, 0.13, 0.44, 0, 0.84, 0.82, 0.18, 0, 1)
  addChamferedPrism(a, 0, 0.44, 0.49, 0, 0.78, 0.76, 0.17, 2, 1)
  addChamferedPrism(a, 0, 0.49, 0.78, 0, 0.74, 0.72, 0.18, 0, 1)
  addChamferedPrism(a, 0, 0.78, 0.825, 0, 0.66, 0.64, 0.16, 2, 1)
  addChamferedPrism(a, 0, 0.825, 0.955, 0, 0.60, 0.58, 0.16, 3, 1)
  addChamferedPrism(a, 0, 0.955, 0.985, 0, 0.62, 0.60, 0.16, 1, 1)
  addBox(a, 0, 0.992, 0, 0.28, 0.025, 0.28, 1, 1)
  addBox(a, 0, 0.56, 0.39, 0.06, 0.82, 0.05, 1, 1)
  addBox(a, 0, 0.56, -0.39, 0.06, 0.82, 0.05, 1, 1)

  return finalizeArchetype(
    a,
    [[0.16, 0.985, 0.12, 0.13], [-0.16, 0.985, -0.12, 0.13]],
    [[0, 1.005, 0]],
    [[0, 0.988, 0, 0.24]]
  )
}

function buildLShapedComplex() {
  const a = createArrays()
  addBox(a, 0, 0.07, 0, 1.02, 0.14, 1.0, 1, 1)
  addBox(a, -0.16, 0.44, -0.14, 0.56, 0.60, 0.56, 0, 1)
  addBox(a, -0.16, 0.76, -0.14, 0.50, 0.05, 0.50, 2, 1)
  addBox(a, -0.16, 0.87, -0.14, 0.46, 0.17, 0.46, 0, 1)
  addParapet(a, -0.16, 0.955, -0.14, 0.48, 0.48, 0.03, 0.038)
  addBox(a, 0.22, 0.34, 0.18, 0.46, 0.40, 0.50, 0, 1)
  addBox(a, 0.22, 0.56, 0.18, 0.40, 0.04, 0.44, 2, 1)
  addParapet(a, 0.22, 0.58, 0.18, 0.46, 0.50, 0.028, 0.036)
  addBox(a, -0.44, 0.48, -0.14, 0.07, 0.78, 0.26, 1, 1)
  addBox(a, -0.16, 0.985, -0.14, 0.24, 0.03, 0.22, 1, 1)

  return finalizeArchetype(
    a,
    [[0.22, 0.58, 0.18, 0.17], [-0.16, 1.0, -0.14, 0.14]],
    [[-0.16, 1.0, -0.14]],
    [[0.22, 0.584, 0.18, 0.18]],
    [[-0.24, 0.96, -0.02]]
  )
}

function buildTwinSkybridgeTowers() {
  const a = createArrays()
  addBox(a, 0, 0.075, 0, 1.08, 0.15, 0.72, 1, 1)
  addBox(a, -0.28, 0.53, 0, 0.38, 0.76, 0.54, 0, 1)
  addBox(a, -0.28, 0.93, 0, 0.33, 0.04, 0.48, 2, 1)
  addBox(a, -0.28, 0.97, 0, 0.36, 0.04, 0.50, 3, 1)
  addParapet(a, -0.28, 0.99, 0, 0.38, 0.52, 0.025, 0.03)
  addBox(a, 0.28, 0.48, 0, 0.38, 0.66, 0.54, 0, 1)
  addBox(a, 0.28, 0.83, 0, 0.33, 0.04, 0.48, 2, 1)
  addParapet(a, 0.28, 0.85, 0, 0.38, 0.52, 0.028, 0.03)
  addBox(a, 0, 0.56, 0, 0.26, 0.068, 0.28, 3, 1)
  addBox(a, 0, 0.522, 0, 0.28, 0.016, 0.30, 1, 1)
  addBox(a, 0, 0.598, 0, 0.28, 0.016, 0.30, 1, 1)

  return finalizeArchetype(
    a,
    [[-0.28, 0.99, 0, 0.13], [0.28, 0.85, 0, 0.13]],
    [[-0.28, 0.995, 0], [0.28, 0.855, 0]],
    [[0.28, 0.854, 0, 0.16]]
  )
}

function buildIndustrialArcology() {
  const a = createArrays()
  addBox(a, 0, 0.09, 0, 1.06, 0.18, 1.02, 1, 1)
  addBox(a, 0, 0.44, 0, 0.78, 0.56, 0.78, 0, 1)
  addBox(a, 0, 0.34, 0, 0.82, 0.055, 0.82, 2, 1)
  addBox(a, 0, 0.64, 0, 0.76, 0.06, 0.76, 2, 1)
  ;[0.26, 0.50, 0.74].forEach((by) => {
    addBox(a, 0, by, 0, 0.96, 0.022, 0.94, 1, 1)
  })
  ;[[-0.44, -0.42], [0.44, -0.42], [-0.44, 0.42], [0.44, 0.42]].forEach(([px, pz]) => {
    addBox(a, px, 0.44, pz, 0.065, 0.72, 0.065, 1, 1)
  })
  addBox(a, 0.46, 0.48, 0.06, 0.06, 0.84, 0.06, 1, 1)
  addBox(a, -0.46, 0.45, -0.08, 0.055, 0.76, 0.055, 1, 1)
  addBox(a, 0, 0.83, 0, 0.62, 0.22, 0.60, 0, 1)
  addParapet(a, 0, 0.94, 0, 0.64, 0.62, 0.036, 0.045)
  addBox(a, -0.14, 0.99, 0, 0.16, 0.08, 0.16, 2, 1)
  addBox(a, 0.14, 0.985, 0.08, 0.14, 0.07, 0.14, 1, 1)

  return finalizeArchetype(
    a,
    [[0.14, 1.02, 0.08, 0.14], [-0.14, 1.03, 0, 0.12]],
    [[0, 1.01, -0.18], [-0.14, 1.03, 0]],
    [[0.18, 0.945, -0.14, 0.16]],
    [[-0.14, 1.03, 0]]
  )
}

/**
 * Mid 5: Stepped Ziggurat / Tapered Corporate Megastructure (Cyberpunk 2077 / Tyrell vibe)
 */
function buildSteppedZiggurat() {
  const a = createArrays()
  addTaperedBox(a, 0, 0.0, 0.42, 0, 1.08, 0.98, 0.82, 0.78, 0, 1)
  addBox(a, 0, 0.445, 0, 0.84, 0.05, 0.80, 2, 1)
  addTaperedBox(a, 0, 0.47, 0.84, 0, 0.78, 0.74, 0.56, 0.54, 0, 1)
  // Brutalist sloped buttress ribs along X edges
  addTaperedBox(a, -0.45, 0.0, 0.82, 0, 0.14, 0.88, 0.08, 0.42, 1, 1)
  addTaperedBox(a, 0.45, 0.0, 0.82, 0, 0.14, 0.88, 0.08, 0.42, 1, 1)
  addBox(a, 0, 0.865, 0, 0.54, 0.05, 0.52, 2, 1)
  addBox(a, 0, 0.935, 0, 0.44, 0.09, 0.42, 3, 1)
  addParapet(a, 0, 0.98, 0, 0.46, 0.44, 0.024, 0.036)

  return finalizeArchetype(
    a,
    [[0.12, 0.985, 0.10, 0.12]],
    [[0, 1.0, 0]],
    [[0, 0.984, -0.04, 0.18]],
    [[-0.12, 0.985, -0.10]]
  )
}

// =============================================================================
// BACKGROUND LOW-POLY LOD ARCHETYPES (LOD 2 — minimal triangles, atmospheric haze)
// =============================================================================

function buildBgLodMonolith() {
  const a = createArrays()
  addBox(a, 0, 0.36, 0, 0.95, 0.72, 0.9, 0, 1)
  addBox(a, 0, 0.86, 0, 0.68, 0.28, 0.66, 0, 1)
  return finalizeArchetype(a, [], [[0, 1.0, 0]], [])
}

function buildBgLodTapered() {
  const a = createArrays()
  addTaperedBox(a, 0, 0.0, 0.88, 0, 1.0, 0.95, 0.64, 0.60, 0, 1)
  addBox(a, 0, 0.94, 0, 0.48, 0.12, 0.46, 1, 1)
  return finalizeArchetype(a, [], [[0, 1.0, 0]], [])
}

/**
 * Reusable tapered 4-leg lattice communication tower geometry (1 instanced draw call).
 */
export function createCommTowerGeometry() {
  const a = createArrays()
  // Tapered lattice corners
  ;[
    [-0.22, -0.22, -0.06, -0.06],
    [0.22, -0.22, 0.06, -0.06],
    [-0.22, 0.22, -0.06, 0.06],
    [0.22, 0.22, 0.06, 0.06],
  ].forEach(([bx, bz, tx, tz]) => {
    const mx = (bx + tx) * 0.5
    const mz = (bz + tz) * 0.5
    addBox(a, mx, 0.5, mz, 0.032, 1.0, 0.032, 1, 1)
  })
  // Horizontal ring platforms + microwave drum
  ;[0.28, 0.56, 0.82].forEach((y) => {
    const s = 0.44 - y * 0.28
    addBox(a, 0, y, 0, s, 0.025, s, 1, 1)
  })
  addBox(a, 0, 0.94, 0, 0.06, 0.16, 0.06, 1, 1)
  addBox(a, 0.11, 0.68, 0, 0.08, 0.12, 0.12, 1, 1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(a.positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(a.normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(a.uvs, 2))
  geo.computeBoundingSphere()
  return geo
}

export function createSkylineArchetypes() {
  return {
    fg: [buildFgMegastructure(), buildFgGlassCorporate()],
    mid: [
      buildSetbackTower(),
      buildChamferedHighRise(),
      buildLShapedComplex(),
      buildTwinSkybridgeTowers(),
      buildIndustrialArcology(),
      buildSteppedZiggurat(),
    ],
    bg: [buildBgLodMonolith(), buildBgLodTapered()],
  }
}

export function disposeSkylineArchetypes(tierSet) {
  if (!tierSet) return
  if (Array.isArray(tierSet)) {
    tierSet.forEach((arch) => arch?.geometry?.dispose())
    return
  }
  ;['fg', 'mid', 'bg'].forEach((k) => {
    tierSet[k]?.forEach((arch) => arch?.geometry?.dispose())
  })
}

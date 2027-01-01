import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Shared vertical datum constants (in train-local space where y = 0 is the TOP OF STEEL RAIL HEAD).
 * Guarantees wheels rest squarely on rails and pantograph contacts the catenary wire cleanly.
 */
export const TRAIN_DIMS = {
  railTopY: 0.48,        // Offset of trainRef inside MetroTrain group (deck top 0.34 + sleeper 0.06 + rail 0.08)
  railGaugeHalf: 0.32,   // Steel rail centers at z = ±0.32
  wheelRadius: 0.175,    // Steel wheel running tread radius
  flangeRadius: 0.198,   // Inner wheel flange radius
  floorBottomY: 0.46,    // Car underframe bottom
  floorTopY: 0.54,       // Cabin floor top
  windowSillY: 0.94,     // Bottom edge of recessed passenger windows
  windowTopY: 1.41,      // Top edge of recessed passenger windows
  roofSideY: 1.56,       // Cant-rail edge where side curves into roof
  roofCrownY: 1.76,      // Peak of curved aluminum roof crown
  carHalfWidth: 0.60,    // Maximum car half-width (total width 1.20m)
  carLength: 4.30,       // Main body length between cab bulkheads / end diaphragms
  carPitch: 4.64,        // Center-to-center spacing between adjacent cars
  noseLength: 1.98,      // Aerodynamic sculpted bullet nose length
  wireHeightAboveRail: 2.52, // Contact wire height in train-local space (world Y inside viaduct = 0.48 + 2.52 = 3.00)
}

function normalizeForMerge(g) {
  const geo = g.index ? g.toNonIndexed() : g.clone()
  if (!geo.attributes.normal) geo.computeVertexNormals()
  if (!geo.attributes.uv) {
    const count = geo.attributes.position.count
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2))
  }
  return geo
}

function safeMerge(list) {
  const prepped = list.map(normalizeForMerge)
  const merged = mergeGeometries(prepped, false)
  prepped.forEach((g) => g.dispose())
  list.forEach((g) => g.dispose())
  if (!merged) throw new Error('Failed to merge metro train BufferGeometries')
  merged.computeVertexNormals()
  return merged
}

/**
 * Generates high-detail 1024x512 brushed stainless-steel / titanium fuselage PBR maps
 * with panel seams, micro-rivets, subtle vertical rain streaks, and restrained Neo Delhi 2099 striping.
 */
export function createMetroBodyTextures() {
  const w = 1024
  const h = 512

  const albedoC = document.createElement('canvas')
  albedoC.width = w
  albedoC.height = h
  const aCtx = albedoC.getContext('2d')

  const roughC = document.createElement('canvas')
  roughC.width = w
  roughC.height = h
  const rCtx = roughC.getContext('2d')

  const bumpC = document.createElement('canvas')
  bumpC.width = w
  bumpC.height = h
  const bCtx = bumpC.getContext('2d')

  // Base pearl-titanium / brushed stainless steel gradient (slightly brighter along upper curve)
  const baseGrad = aCtx.createLinearGradient(0, 0, 0, h)
  baseGrad.addColorStop(0.0, '#b8c3d4')
  baseGrad.addColorStop(0.32, '#cfd8e4')
  baseGrad.addColorStop(0.68, '#b8c4d4')
  baseGrad.addColorStop(1.0, '#8d9bb0')
  aCtx.fillStyle = baseGrad
  aCtx.fillRect(0, 0, w, h)

  rCtx.fillStyle = '#4c4c4c' // roughness ~0.30 brushed metal base
  rCtx.fillRect(0, 0, w, h)

  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, w, h)

  // Horizontal brushed-metal micro-grain
  for (let y = 0; y < h; y += 2) {
    const shade = (Math.sin(y * 1.7) * 0.5 + 0.5) * 14
    aCtx.fillStyle = `rgba(255,255,255,${(shade * 0.004).toFixed(4)})`
    aCtx.fillRect(0, y, w, 1)
    const rg = 66 + Math.round(shade * 1.6)
    rCtx.fillStyle = `rgb(${rg},${rg},${rg})`
    rCtx.fillRect(0, y, w, 1)
  }

  // Subtle vertical rain-streak weathering & grime toward lower edge
  for (let i = 0; i < 65; i += 1) {
    const sx = ((i * 97 + 13) % w)
    const sw = 2 + (i % 5)
    const sg = aCtx.createLinearGradient(0, 0, 0, h)
    sg.addColorStop(0, 'rgba(18,24,38,0.10)')
    sg.addColorStop(0.5, 'rgba(20,28,44,0.03)')
    sg.addColorStop(1, 'rgba(15,20,30,0.16)')
    aCtx.fillStyle = sg
    aCtx.fillRect(sx, 0, sw, h)
    rCtx.fillStyle = 'rgba(155,155,155,0.22)'
    rCtx.fillRect(sx, 0, sw, h)
  }

  // Structural aluminum panel seam lines (vertical + horizontal beltline)
  const seamsX = [16, 148, 256, 384, 512, 640, 768, 876, 1008]
  seamsX.forEach((sx) => {
    aCtx.fillStyle = 'rgba(20,28,42,0.52)'
    aCtx.fillRect(sx, 0, 2, h)
    aCtx.fillStyle = 'rgba(240,248,255,0.34)'
    aCtx.fillRect(sx + 2, 0, 1, h)
    bCtx.fillStyle = '#383838'
    bCtx.fillRect(sx, 0, 2, h)
    rCtx.fillStyle = '#9e9e9e'
    rCtx.fillRect(sx, 0, 3, h)

    // Micro-rivets along panel edges
    for (let ry = 18; ry < h - 18; ry += 32) {
      bCtx.fillStyle = '#b4b4b4'
      bCtx.beginPath()
      bCtx.arc(sx + 7, ry, 1.5, 0, Math.PI * 2)
      bCtx.fill()
    }
  })

  // Horizontal lap seam near waist & lower skirt
  ;[128, 368].forEach((sy) => {
    aCtx.fillStyle = 'rgba(18,26,40,0.45)'
    aCtx.fillRect(0, sy, w, 2)
    bCtx.fillStyle = '#3e3e3e'
    bCtx.fillRect(0, sy, w, 2)
  })

  // Subtle Japanese metro navy/charcoal window-belt livery band & amber/cyan pinstripes
  aCtx.fillStyle = 'rgba(22,33,52,0.68)'
  aCtx.fillRect(0, 256, w, 22)
  aCtx.fillStyle = '#d46b3b'
  aCtx.fillRect(0, 278, w, 14)

  // Fleet numbering stencil
  aCtx.fillStyle = 'rgba(18,28,44,0.78)'
  aCtx.font = '700 26px "JetBrains Mono", monospace'
  aCtx.fillText('NDM-2099', 36, 336)
  aCtx.fillStyle = 'rgba(26,38,56,0.62)'
  aCtx.font = '600 16px "JetBrains Mono", monospace'
  aCtx.fillText('RAPID EXPRESS // 04', 790, 332)

  // Lower edge road grime band
  const grime = aCtx.createLinearGradient(0, h * 0.72, 0, h)
  grime.addColorStop(0, 'rgba(12,16,24,0)')
  grime.addColorStop(1, 'rgba(10,14,22,0.48)')
  aCtx.fillStyle = grime
  aCtx.fillRect(0, h * 0.72, w, h * 0.28)

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.anisotropy = 4
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  return {
    map: makeTex(albedoC, true),
    roughnessMap: makeTex(roughC, false),
    bumpMap: makeTex(bumpC, false),
  }
}

/**
 * Weathered poured-concrete textures for the elevated viaduct deck, parapets, and piers.
 */
export function createViaductConcreteTextures() {
  const size = 512
  const aC = document.createElement('canvas')
  aC.width = size
  aC.height = size
  const aCtx = aC.getContext('2d')

  const rC = document.createElement('canvas')
  rC.width = size
  rC.height = size
  const rCtx = rC.getContext('2d')

  const bC = document.createElement('canvas')
  bC.width = size
  bC.height = size
  const bCtx = bC.getContext('2d')

  aCtx.fillStyle = '#2b3240'
  aCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = '#c8c8c8'
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)

  // Mottled concrete aggregate noise
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 173) % size
    const y = (i * 251 + i * 7) % size
    const rad = 8 + (i % 26)
    const bright = i % 2 === 0
    aCtx.fillStyle = bright ? 'rgba(130,145,168,0.06)' : 'rgba(10,14,22,0.12)'
    aCtx.beginPath()
    aCtx.arc(x, y, rad, 0, Math.PI * 2)
    aCtx.fill()

    rCtx.fillStyle = bright ? 'rgba(155,155,155,0.18)' : 'rgba(220,220,220,0.18)'
    rCtx.beginPath()
    rCtx.arc(x, y, rad, 0, Math.PI * 2)
    rCtx.fill()

    bCtx.fillStyle = bright ? 'rgba(160,160,160,0.18)' : 'rgba(95,95,95,0.18)'
    bCtx.beginPath()
    bCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2)
    bCtx.fill()
  }

  // Expansion joints & rain drip stains
  ;[0, 128, 256, 384].forEach((jx) => {
    aCtx.fillStyle = 'rgba(8,10,16,0.55)'
    aCtx.fillRect(jx, 0, 3, size)
    bCtx.fillStyle = '#2c2c2c'
    bCtx.fillRect(jx, 0, 3, size)
    const drip = aCtx.createLinearGradient(0, 0, 0, size)
    drip.addColorStop(0, 'rgba(16,12,10,0.28)')
    drip.addColorStop(0.65, 'rgba(12,14,20,0.12)')
    drip.addColorStop(1, 'rgba(12,14,20,0.02)')
    aCtx.fillStyle = drip
    aCtx.fillRect(jx + 4, 0, 14, size)
  })

  // Damp glossy rain patches near concrete surface for headlights to catch
  for (let i = 0; i < 6; i += 1) {
    const px = 40 + ((i * 83) % 430)
    const py = 50 + ((i * 127) % 400)
    const rg = rCtx.createRadialGradient(px, py, 6, px, py, 64)
    rg.addColorStop(0, 'rgba(48,48,48,0.68)')
    rg.addColorStop(1, 'rgba(48,48,48,0)')
    rCtx.fillStyle = rg
    rCtx.fillRect(px - 64, py - 64, 128, 128)
  }

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(14, 1)
    tex.anisotropy = 4
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  return {
    map: makeTex(aC, true),
    roughnessMap: makeTex(rC, false),
    bumpMap: makeTex(bC, false),
  }
}

/**
 * Crisp dot-matrix LED destination display texture.
 */
export function createDestinationTexture(mainText = 'DEL-2099 CENTRAL', subText = 'RAPID EXP') {
  const w = 512
  const h = 96
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#050910'
  ctx.fillRect(0, 0, w, h)

  // Orange route badge box on left
  ctx.fillStyle = '#f0783c'
  ctx.fillRect(8, 12, 134, 72)
  ctx.fillStyle = '#070c14'
  ctx.font = '800 26px "JetBrains Mono", monospace'
  ctx.fillText(subText, 18, 58)

  // Crisp cyan LED main destination text
  ctx.fillStyle = '#9cf4ff'
  ctx.font = '800 34px "JetBrains Mono", monospace'
  ctx.fillText(mainText, 152, 59)

  // Subtle LED matrix grid lines
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h)
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)

  // Bottom warm accent border
  ctx.fillStyle = 'rgba(255,146,78,0.85)'
  ctx.fillRect(0, h - 5, w, 5)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * True 3D curved side-wall lower section (tumblehome curve from underframe y=0.46 to sill y=0.94)
 * with smooth cylindrical UV wrapping so metallic brushing and stripes look continuous.
 */
export function buildCurvedLowerWallGeometry(length = TRAIN_DIMS.carLength, side = 1) {
  const geo = new THREE.BufferGeometry()
  const positions = []
  const uvs = []
  const indices = []

  const segY = 6
  const segX = 1
  const hw = TRAIN_DIMS.carHalfWidth
  const y0 = TRAIN_DIMS.floorBottomY
  const y1 = TRAIN_DIMS.windowSillY

  // Profile curve z(t) bowing slightly outward like a real Japanese metro body
  const zAt = (t) => {
    const bulge = Math.sin(t * Math.PI * 0.72) * 0.035
    const base = hw - (1 - t) * (1 - t) * 0.075
    return (base + bulge) * side
  }

  for (let ix = 0; ix <= segX; ix += 1) {
    const ux = ix / segX
    const x = -length * 0.5 + ux * length
    for (let iy = 0; iy <= segY; iy += 1) {
      const ty = iy / segY
      const y = y0 + ty * (y1 - y0)
      positions.push(x, y, zAt(ty))
      uvs.push(ux, 0.06 + ty * 0.44)
    }
  }

  const stride = segY + 1
  for (let ix = 0; ix < segX; ix += 1) {
    for (let iy = 0; iy < segY; iy += 1) {
      const a = ix * stride + iy
      const b = (ix + 1) * stride + iy
      const c = (ix + 1) * stride + (iy + 1)
      const d = ix * stride + (iy + 1)
      if (side > 0) indices.push(a, b, c, a, c, d)
      else indices.push(a, c, b, a, d, c)
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Curved aluminum roof crown + upper window header cant-rails (smooth continuous arch from -Z to +Z).
 */
export function buildCurvedRoofGeometry(length = TRAIN_DIMS.carLength) {
  const hw = TRAIN_DIMS.carHalfWidth
  const yTopWin = TRAIN_DIMS.windowTopY
  const ySide = TRAIN_DIMS.roofSideY
  const yCrown = TRAIN_DIMS.roofCrownY

  const pts = []
  const seg = 20
  for (let i = 0; i <= seg; i += 1) {
    const u = i / seg // 0 = -Z cant-rail, 0.5 = crown, 1 = +Z cant-rail
    const ang = (u - 0.5) * Math.PI // -pi/2 to +pi/2
    const z = Math.sin(ang) * hw
    // Flattened metro roof arch with crisper curved shoulder eaves
    const cosA = Math.cos(ang)
    const y = ySide + Math.pow(cosA, 0.62) * (yCrown - ySide)
    pts.push([y, z])
  }

  // Build double-sided closed shell with thickness so edges look solid near doors/ends
  const shape = new THREE.Shape()
  shape.moveTo(-hw, yTopWin)
  shape.lineTo(-hw, ySide)
  for (let i = 0; i <= seg; i += 1) {
    shape.lineTo(pts[i][1], pts[i][0])
  }
  shape.lineTo(hw, yTopWin)
  shape.lineTo(hw - 0.055, yTopWin)
  shape.lineTo(hw - 0.055, ySide - 0.01)
  for (let i = seg; i >= 0; i -= 1) {
    const z = pts[i][1] * 0.91
    const y = pts[i][0] - 0.052
    shape.lineTo(z, y)
  }
  shape.lineTo(-hw + 0.055, yTopWin)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 1,
  })
  // Shape XY -> X=z, Y=y, extruded along +Z -> rotate so extrusion runs along X
  geo.rotateY(Math.PI / 2)
  geo.translate(-length * 0.5, 0, 0)
  geo.computeVertexNormals()
  return geo
}

/**
 * True 3D lofted compound-curvature aerodynamic bullet nose (Shinkansen N700S / E5 / Yurikamome silhouette).
 * Smoothly tapers in BOTH width (Z) and height (Y) with swept duckbill prow and rounded cheeks.
 */
export function buildBulletNoseGeometry(length = TRAIN_DIMS.noseLength, isFront = true) {
  const dir = isFront ? 1 : -1
  const uSegs = 22 // Longitudinal stations along X
  const vSegs = 24 // Circumferential cross-section segments
  const hw = TRAIN_DIMS.carHalfWidth
  const baseY = TRAIN_DIMS.floorBottomY
  const topY = TRAIN_DIMS.roofCrownY
  const sideY = TRAIN_DIMS.roofSideY

  const positions = []
  const uvs = []
  const indices = []

  // Cross-section superellipse around yCenter/halfH/halfZ at normalized station u ∈ [0, 1]
  for (let iu = 0; iu <= uSegs; iu += 1) {
    const u = iu / uSegs
    const x = dir * (u * length)

    // Smooth aerodynamic roof sweep (keeps cab headroom up to u~0.28, then sleek S-curve down)
    const roofT = Math.pow(Math.max(0, 1 - u), 0.72)
    const duckbillDrop = Math.pow(u, 1.55) * 0.14
    const yMax = baseY + 0.34 + (topY - (baseY + 0.34)) * roofT - duckbillDrop

    // Subtle rising lower skirt / cowcatcher aerodynamic chin
    const yMin = baseY - 0.16 * (1 - Math.pow(u, 1.8)) + Math.pow(u, 2.2) * 0.18

    // Cheek width curve (stays full at cab bulkhead, rounds crisply toward sleek aerodynamic snout)
    const zScale = Math.pow(Math.max(0.015, 1 - Math.pow(u, 1.85)), 0.54)
    const halfZ = Math.max(0.04, hw * zScale)

    // Flatten slightly at the very tip
    const midY = (yMax + yMin) * 0.5
    const halfY = Math.max(0.03, (yMax - yMin) * 0.5)

    // Superellipse exponent: boxier/metro-like at bulkhead (2.6), rounder/streamlined at tip (2.0)
    const exp = 2.6 - u * 0.65

    for (let iv = 0; iv <= vSegs; iv += 1) {
      const v = iv / vSegs
      const theta = v * Math.PI * 2 // 0..2pi
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      const sy = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / exp)
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / exp)

      // Slight extra flat underbelly tucked inward & smooth side tumblehome
      let y = midY + sy * halfY
      let z = sz * halfZ
      if (y > sideY * roofT + (baseY + 0.3) * (1 - roofT)) {
        z *= 0.96
      }

      // Close nose tip cleanly at u = 1
      if (iu === uSegs) {
        y = midY - 0.04
        z *= 0.18
      }

      positions.push(x, y, z)
      uvs.push(u * 0.65, 0.5 + sz * 0.45)
    }
  }

  const stride = vSegs + 1
  for (let iu = 0; iu < uSegs; iu += 1) {
    for (let iv = 0; iv < vSegs; iv += 1) {
      const a = iu * stride + iv
      const b = (iu + 1) * stride + iv
      const c = (iu + 1) * stride + (iv + 1)
      const d = iu * stride + (iv + 1)
      if (dir > 0) indices.push(a, c, b, a, d, c)
      else indices.push(a, b, c, a, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Compound-curved panoramic wraparound windshield glass conforming right onto the lofted nose upper curve.
 */
export function buildNoseWindshieldGeometry(length = TRAIN_DIMS.noseLength, isFront = true) {
  const dir = isFront ? 1 : -1
  const hw = TRAIN_DIMS.carHalfWidth
  const baseY = TRAIN_DIMS.floorBottomY
  const topY = TRAIN_DIMS.roofCrownY

  const uStart = 0.06
  const uEnd = 0.56
  const uSegs = 10
  const vSegs = 14

  const positions = []
  const uvs = []
  const indices = []

  for (let iu = 0; iu <= uSegs; iu += 1) {
    const tu = iu / uSegs
    const u = uStart + tu * (uEnd - uStart)
    const x = dir * (u * length) + dir * 0.028

    const roofT = Math.pow(Math.max(0, 1 - u), 0.72)
    const duckbillDrop = Math.pow(u, 1.55) * 0.14
    const yMax = baseY + 0.34 + (topY - (baseY + 0.34)) * roofT - duckbillDrop
    const yMin = baseY - 0.16 * (1 - Math.pow(u, 1.8)) + Math.pow(u, 2.2) * 0.18
    const zScale = Math.pow(Math.max(0.015, 1 - Math.pow(u, 1.85)), 0.54)
    const halfZ = Math.max(0.04, hw * zScale)
    const midY = (yMax + yMin) * 0.5
    const halfY = Math.max(0.03, (yMax - yMin) * 0.5)
    const exp = 2.6 - u * 0.65

    // Narrow angular span around the top-front brow (-0.34pi .. +0.34pi)
    const span = 0.38 - tu * 0.08
    for (let iv = 0; iv <= vSegs; iv += 1) {
      const tv = iv / vSegs
      const theta = (tv - 0.5) * 2 * Math.PI * span
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      const sy = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / exp)
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / exp)
      const y = midY + sy * halfY + 0.022
      const z = sz * halfZ * 0.96
      positions.push(x, y, z)
      uvs.push(tv, tu)
    }
  }

  const stride = vSegs + 1
  for (let iu = 0; iu < uSegs; iu += 1) {
    for (let iv = 0; iv < vSegs; iv += 1) {
      const a = iu * stride + iv
      const b = (iu + 1) * stride + iv
      const c = (iu + 1) * stride + (iv + 1)
      const d = iu * stride + (iv + 1)
      if (dir > 0) indices.push(a, c, b, a, d, c)
      else indices.push(a, b, c, a, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * True lathed steel railway wheel pair on an axle (flanged wheels + dished web + disc brake rotor).
 */
export function buildWheelsetGeometry() {
  const r = TRAIN_DIMS.wheelRadius
  const rf = TRAIN_DIMS.flangeRadius
  const gHalf = TRAIN_DIMS.railGaugeHalf

  const makeSingleWheel = (side) => {
    // Profile along X (radius) and Y (axial offset), Lathe rotates around Y
    const inner = -0.042 * side
    const outer = 0.042 * side
    const flange = -0.028 * side
    const pts = [
      new THREE.Vector2(0.036, inner),
      new THREE.Vector2(rf, inner),
      new THREE.Vector2(rf, flange),
      new THREE.Vector2(r + 0.004, flange * 0.4),
      new THREE.Vector2(r - 0.003, outer),
      new THREE.Vector2(r - 0.025, outer),
      new THREE.Vector2(r - 0.04, outer * 0.45),
      new THREE.Vector2(0.06, outer * 0.45),
      new THREE.Vector2(0.036, outer * 0.9),
      new THREE.Vector2(0.036, inner),
    ]
    const w = new THREE.LatheGeometry(pts, 18)
    w.rotateX(Math.PI / 2)
    w.translate(0, 0, side * gHalf)
    return w
  }

  const axle = new THREE.CylinderGeometry(0.032, 0.032, gHalf * 2 + 0.24, 10)
  axle.rotateX(Math.PI / 2)

  // Inner disc brake rotors mounted near each wheel
  const discL = new THREE.CylinderGeometry(0.118, 0.118, 0.022, 14)
  discL.rotateX(Math.PI / 2)
  discL.translate(0, 0, -(gHalf - 0.08))

  const discR = new THREE.CylinderGeometry(0.118, 0.118, 0.022, 14)
  discR.rotateX(Math.PI / 2)
  discR.translate(0, 0, gHalf - 0.08)

  return safeMerge([makeSingleWheel(1), makeSingleWheel(-1), axle, discL, discR])
}

/**
 * Low-profile aerodynamic beveled HVAC pod fairing for the metro roof.
 */
export function buildHvacPodGeometry(length = 1.68, width = 0.78, height = 0.16) {
  const shape = new THREE.Shape()
  const hw = width * 0.5
  shape.moveTo(-hw, 0)
  shape.lineTo(hw, 0)
  shape.lineTo(hw - 0.09, height)
  shape.lineTo(-hw + 0.09, height)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.035,
    bevelSegments: 2,
  })
  geo.rotateY(Math.PI / 2)
  geo.translate(-length * 0.5, 0, 0)
  geo.computeVertexNormals()
  return geo
}

/**
 * Curved acoustic underbody skirt fairing with beveled ends between the bogies.
 */
export function buildSkirtFairingGeometry(length = 1.88) {
  const shape = new THREE.Shape()
  shape.moveTo(-length * 0.5, 0.25)
  shape.lineTo(length * 0.5, 0.25)
  shape.lineTo(length * 0.5 + 0.11, 0.46)
  shape.lineTo(-length * 0.5 - 0.11, 0.46)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
  })
  geo.translate(0, 0, -0.03)
  geo.computeVertexNormals()
  return geo
}

/**
 * Trapezoidal Japanese concrete box-girder viaduct beam cross-section extruded along X.
 */
export function buildViaductGirderGeometry(span = 136) {
  const shape = new THREE.Shape()
  // Bottom narrow stem -> flared angled wings -> flat wide deck top at y = +0.34
  shape.moveTo(-0.72, -0.58)
  shape.lineTo(0.72, -0.58)
  shape.lineTo(0.84, -0.10)
  shape.lineTo(1.28, 0.22)
  shape.lineTo(1.28, 0.34)
  shape.lineTo(-1.28, 0.34)
  shape.lineTo(-1.28, 0.22)
  shape.lineTo(-0.84, -0.10)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: false,
  })
  geo.rotateY(Math.PI / 2)
  geo.translate(-span * 0.5, 0, 0)
  geo.computeVertexNormals()
  return geo
}

/**
 * Soft additive volumetric headlight beam shader (eliminates hard cone silhouette edges).
 */
export const headlightBeamVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`

export const headlightBeamFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vec3 V = normalize(vViewPos);
    float edgeFade = pow(abs(dot(normalize(vNormalV), V)), 1.65);
    // vUv.y = 1.0 at cone apex (headlight), 0.0 at far base
    float lenFade = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
    float boost = mix(0.28, 1.15, vUv.y);
    float alpha = edgeFade * lenFade * boost * uIntensity;
    gl_FragColor = vec4(uColor, alpha);
  }
`

import * as THREE from 'three'

// Lightweight deterministic PRNG so every surface looks handcrafted and repeatable.
function makeRng(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function finalizeTexture(canvas, { repeat = [1, 1], color = false, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  tex.repeat.set(repeat[0], repeat[1])
  if (color) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Convert a grayscale height canvas into a tangent-space normal map via Sobel gradients.
 */
function heightCanvasToNormalCanvas(heightCanvas, strength = 2.0) {
  const w = heightCanvas.width
  const h = heightCanvas.height
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data
  const outC = document.createElement('canvas')
  outC.width = w
  outC.height = h
  const octx = outC.getContext('2d')
  const img = octx.createImageData(w, h)
  const dst = img.data

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w
    const wy = ((y % h) + h) % h
    return src[(wy * w + wx) * 4] / 255
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1)
      const t = sample(x, y - 1)
      const tr = sample(x + 1, y - 1)
      const l = sample(x - 1, y)
      const r = sample(x + 1, y)
      const bl = sample(x - 1, y + 1)
      const b = sample(x, y + 1)
      const br = sample(x + 1, y + 1)

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength
      const dz = 1.0
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz)

      const idx = (y * w + x) * 4
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255)
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255)
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255)
      dst[idx + 3] = 255
    }
  }
  octx.putImageData(img, 0, 0)
  return outC
}

/**
 * Non-repeating 2048x1024 industrial rooftop PBR membrane (albedo, normal, roughness, aoMap, puddleMask):
 * - Matches the exact 46x26m deck (repeat: [1, 1]) for ~2.2cm/texel crispness with zero tiling.
 * - Blends matte concrete slabs, asphalt cold-patches, rolled bitumen tar-roofing felt strips,
 *   weathered steel service panels, crushed ballast gravel beds, branching cracks, dirt/soot grime,
 *   water-drainage flow stains, and 7 small sharply contoured irregular rain puddles (~15% coverage).
 */
export function createRooftopConcreteMaps() {
  const W = 1024
  const H = 512
  const DECK_W = 46
  const DECK_D = 26
  const DECK_Z = -2
  const rand = makeRng(104729)

  // Convert world-space (wx, wz) on the rooftop deck to canvas pixels
  const wxToPx = (wx) => ((wx + DECK_W * 0.5) / DECK_W) * W
  const wzToPy = (wz) => (0.5 + (wz - DECK_Z) / DECK_D) * H

  const makeCanvas = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c
  }

  const colorC = makeCanvas()
  const bumpC = makeCanvas()
  const roughC = makeCanvas()
  const aoC = makeCanvas()
  const maskC = makeCanvas()

  const cctx = colorC.getContext('2d')
  const bctx = bumpC.getContext('2d')
  const rctx = roughC.getContext('2d')
  const actx = aoC.getContext('2d')
  const mctx = maskC.getContext('2d')

  // Matte weathered slate-concrete base (roughness ~0.90 — zero mirror sheen on dry roof)
  cctx.fillStyle = '#2d333f'
  cctx.fillRect(0, 0, W, H)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, W, H)
  rctx.fillStyle = 'rgb(230,230,230)'
  rctx.fillRect(0, 0, W, H)
  actx.fillStyle = 'rgb(245,245,245)'
  actx.fillRect(0, 0, W, H)
  mctx.fillStyle = '#000000'
  mctx.fillRect(0, 0, W, H)

  // 1. Concrete expansion slab grid with subtle slab-to-slab tonal variation & recessed joints
  const slabW = 96
  const slabH = 74
  for (let sy = 0; sy < H; sy += slabH) {
    for (let sx = 0; sx < W; sx += slabW) {
      const tone = Math.floor((rand() - 0.5) * 18)
      const warm = Math.floor((rand() - 0.5) * 6)
      cctx.fillStyle = `rgba(${46 + tone + warm},${50 + tone},${60 + tone - warm},0.55)`
      cctx.fillRect(sx, sy, slabW - 2, slabH - 2)

      const rv = 216 + Math.floor(rand() * 28) // 0.85..0.96 matte concrete roughness
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`
      rctx.fillRect(sx, sy, slabW - 2, slabH - 2)

      // Recessed dark concrete expansion joint + AO crease
      cctx.fillStyle = 'rgba(10,12,17,0.82)'
      cctx.fillRect(sx + slabW - 2, sy, 2, slabH)
      cctx.fillRect(sx, sy + slabH - 2, slabW, 2)
      bctx.fillStyle = 'rgb(62,62,62)'
      bctx.fillRect(sx + slabW - 2, sy, 2.5, slabH)
      bctx.fillRect(sx, sy + slabH - 2, slabW, 2.5)
      actx.fillStyle = 'rgb(142,142,142)'
      actx.fillRect(sx + slabW - 3, sy, 4, slabH)
      actx.fillRect(sx, sy + slabH - 3, slabW, 4)
    }
  }

  // 2. Rolled bitumen tar-roofing felt strips across mid/rear zones with raised glossy-black tar beads
  const stripYStarts = [86, 148, 210]
  stripYStarts.forEach((sy, sIdx) => {
    const sh = 58
    const xStart = sIdx % 2 === 0 ? 90 : 160
    const xWidth = 740
    cctx.fillStyle = 'rgba(20,23,30,0.46)'
    cctx.fillRect(xStart, sy, xWidth, sh)
    rctx.fillStyle = 'rgba(206,206,206,0.55)'
    rctx.fillRect(xStart, sy, xWidth, sh)

    // Mopped black bitumen lap seam (slightly lower roughness ~0.46, raised height)
    cctx.fillStyle = 'rgba(8,10,14,0.9)'
    cctx.fillRect(xStart, sy + sh - 3, xWidth, 4)
    bctx.fillStyle = 'rgb(166,166,166)'
    bctx.fillRect(xStart, sy + sh - 2, xWidth, 3)
    rctx.fillStyle = 'rgb(118,118,118)'
    rctx.fillRect(xStart, sy + sh - 2, xWidth, 3)
    actx.fillStyle = 'rgb(165,165,165)'
    actx.fillRect(xStart, sy + sh - 3, xWidth, 5)
  })

  // 3. Broad organic asphalt weathering, soot, and dirt accumulation patches
  for (let i = 0; i < 84; i += 1) {
    const x = rand() * W
    const y = rand() * H
    const rad = 28 + rand() * 98
    const isDirt = rand() > 0.34
    const cg = cctx.createRadialGradient(x, y, 4, x, y, rad)
    cg.addColorStop(
      0,
      isDirt
        ? `rgba(${18 + Math.floor(rand() * 10)},${18 + Math.floor(rand() * 8)},${20 + Math.floor(rand() * 8)},0.38)`
        : 'rgba(68,74,86,0.22)'
    )
    cg.addColorStop(1, 'rgba(0,0,0,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(x, y, rad, 0, Math.PI * 2)
    cctx.fill()

    const rg = rctx.createRadialGradient(x, y, 4, x, y, rad)
    rg.addColorStop(0, isDirt ? 'rgba(244,244,244,0.45)' : 'rgba(195,195,195,0.28)')
    rg.addColorStop(1, 'rgba(230,230,230,0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(x, y, rad, 0, Math.PI * 2)
    rctx.fill()

    if (isDirt) {
      const ag = actx.createRadialGradient(x, y, 5, x, y, rad * 0.85)
      ag.addColorStop(0, 'rgba(170,170,170,0.34)')
      ag.addColorStop(1, 'rgba(245,245,245,0)')
      actx.fillStyle = ag
      actx.beginPath()
      actx.arc(x, y, rad * 0.85, 0, Math.PI * 2)
      actx.fill()
    }
  }

  // 4. Irregular polygonal asphalt cold-patch repairs breaking up slab rhythm
  const asphaltPatches = [
    [-2.4, -3.2, 2.8, 1.5],
    [3.8, -4.6, 2.4, 1.4],
    [0.2, -7.2, 3.2, 1.3],
    [-6.2, -6.8, 2.6, 1.8],
    [6.8, -2.2, 2.9, 1.6],
    [-0.8, -0.5, 2.2, 1.2],
  ]
  asphaltPatches.forEach(([wx, wz, pwM, pdM]) => {
    const cx = wxToPx(wx)
    const cy = wzToPy(wz)
    const pw = (pwM / DECK_W) * W
    const ph = (pdM / DECK_D) * H
    const pts = 10
    const trace = (ctx) => {
      ctx.beginPath()
      for (let i = 0; i <= pts; i += 1) {
        const a = (i / pts) * Math.PI * 2
        const rMod = 0.78 + rand() * 0.42
        const px = cx + Math.cos(a) * pw * 0.5 * rMod
        const py = cy + Math.sin(a) * ph * 0.5 * rMod
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
    }
    trace(cctx)
    cctx.fillStyle = 'rgba(18,21,28,0.68)'
    cctx.fill()
    cctx.strokeStyle = 'rgba(8,10,14,0.85)'
    cctx.lineWidth = 2.0
    cctx.stroke()

    trace(rctx)
    rctx.fillStyle = 'rgb(208,208,208)'
    rctx.fill()
    rctx.strokeStyle = 'rgb(112,112,112)'
    rctx.lineWidth = 2.5
    rctx.stroke()

    trace(bctx)
    bctx.fillStyle = 'rgb(142,142,142)'
    bctx.fill()
    bctx.strokeStyle = 'rgb(172,172,172)'
    bctx.lineWidth = 2.5
    bctx.stroke()
  })

  // 5. Crushed ballast gravel beds along parapet border & cable/utility margins
  const drawGravelZone = (wx1, wz1, wx2, wz2, density) => {
    const x1 = wxToPx(wx1)
    const y1 = wzToPy(wz1)
    const x2 = wxToPx(wx2)
    const y2 = wzToPy(wz2)
    const zw = x2 - x1
    const zh = y2 - y1
    cctx.fillStyle = 'rgba(34,36,42,0.5)'
    cctx.fillRect(x1, y1, zw, zh)
    rctx.fillStyle = 'rgb(246,246,246)' // ultra-matte gravel!
    rctx.fillRect(x1, y1, zw, zh)
    for (let i = 0; i < density; i += 1) {
      const gx = x1 + rand() * zw
      const gy = y1 + rand() * zh
      const gr = 1.0 + rand() * 1.8
      const shade = 40 + Math.floor(rand() * 44)
      cctx.fillStyle = `rgb(${shade + 2},${shade},${shade + 4})`
      cctx.fillRect(gx, gy, gr, gr * (0.7 + rand() * 0.5))
      const bv = 138 + Math.floor(rand() * 92)
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`
      bctx.fillRect(gx, gy, gr, gr)
      const av = 155 + Math.floor(rand() * 65)
      actx.fillStyle = `rgb(${av},${av},${av})`
      actx.fillRect(gx + 0.5, gy + 0.5, gr, gr)
    }
  }
  drawGravelZone(-16, -10.8, 16, -9.15, 2800) // deep ballast bed along back parapet wall
  drawGravelZone(-11, -9.1, -6.4, -7.2, 900)   // around kiosk rear flank
  drawGravelZone(7.8, -9.2, 12.6, -6.6, 1100)  // around water tank stilts

  // 6. Fine mineral concrete aggregate noise across entire deck (tactile real micro-bump)
  for (let i = 0; i < 16000; i += 1) {
    const x = rand() * W
    const y = rand() * H
    const s = 1 + rand() * 1.6
    const delta = Math.floor((rand() - 0.5) * 22)
    cctx.fillStyle = `rgba(${46 + delta},${50 + delta},${60 + delta},0.46)`
    cctx.fillRect(x, y, s, s)
    const bv = Math.max(82, Math.min(182, 128 + delta * 2.4))
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, s, s)
  }

  // 7. Embedded weathered steel maintenance panel plates flush on deck (before cracks/stains)
  const metalPanels = [
    [-2.9, -1.9, 1.55, 1.15],
    [1.6, -6.2, 1.45, 1.05],
    [4.4, -1.5, 1.15, 0.95],
  ]
  metalPanels.forEach(([wx, wz, mw, md]) => {
    const px = wxToPx(wx - mw * 0.5)
    const py = wzToPy(wz - md * 0.5)
    const wpx = (mw / DECK_W) * W
    const hpx = (md / DECK_D) * H
    cctx.fillStyle = '#384152'
    cctx.fillRect(px, py, wpx, hpx)
    cctx.strokeStyle = 'rgba(84,48,32,0.72)' // oxidized rust frame edge
    cctx.lineWidth = 2.5
    cctx.strokeRect(px, py, wpx, hpx)
    rctx.fillStyle = 'rgb(122,122,122)' // brushed steel roughness ~0.48
    rctx.fillRect(px, py, wpx, hpx)
    bctx.fillStyle = 'rgb(154,154,154)'
    bctx.fillRect(px, py, wpx, hpx)
    actx.strokeStyle = 'rgb(125,125,125)'
    actx.lineWidth = 3
    actx.strokeRect(px, py, wpx, hpx)
  })

  // 8. Branching stress cracks with recessed normal & crumbled lip highlights
  for (let i = 0; i < 32; i += 1) {
    let cx = 140 + rand() * (W - 280)
    let cy = 88 + rand() * (H - 170)
    cctx.beginPath()
    bctx.beginPath()
    rctx.beginPath()
    actx.beginPath()
    cctx.moveTo(cx, cy)
    bctx.moveTo(cx, cy)
    rctx.moveTo(cx, cy)
    actx.moveTo(cx, cy)
    for (let s = 0; s < 9; s += 1) {
      cx += (rand() - 0.5) * 38
      cy += (rand() - 0.5) * 28
      cctx.lineTo(cx, cy)
      bctx.lineTo(cx, cy)
      rctx.lineTo(cx, cy)
      actx.lineTo(cx, cy)
    }
    cctx.strokeStyle = 'rgba(8,10,14,0.84)'
    cctx.lineWidth = 1.2 + rand() * 1.0
    cctx.stroke()
    bctx.strokeStyle = 'rgb(44,44,44)'
    bctx.lineWidth = 1.8
    bctx.stroke()
    rctx.strokeStyle = 'rgb(112,112,112)'
    rctx.lineWidth = 1.6
    rctx.stroke()
    actx.strokeStyle = 'rgb(118,118,118)'
    actx.lineWidth = 2.4
    actx.stroke()
  }

  // 9. Dark damp water-flow stains pulling visually into drainage channel locations
  ;[
    [1.6, -3.42, 2.6, 1.3],
    [5.6, -5.2, 2.2, 1.15],
    [-1.5, -7.85, 2.4, 1.15],
  ].forEach(([wx, wz, rxM, rzM]) => {
    const cx = wxToPx(wx)
    const cy = wzToPy(wz)
    const rx = (rxM / DECK_W) * W
    const ry = (rzM / DECK_D) * H
    cctx.save()
    cctx.translate(cx, cy)
    cctx.scale(1, ry / rx)
    const cg = cctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    cg.addColorStop(0, 'rgba(10,13,18,0.68)')
    cg.addColorStop(0.65, 'rgba(14,18,24,0.32)')
    cg.addColorStop(1, 'rgba(14,18,24,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(0, 0, rx, 0, Math.PI * 2)
    cctx.fill()
    cctx.restore()

    rctx.save()
    rctx.translate(cx, cy)
    rctx.scale(1, ry / rx)
    const rg = rctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    rg.addColorStop(0, 'rgba(105,105,105,0.65)')
    rg.addColorStop(1, 'rgba(230,230,230,0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(0, 0, rx, 0, Math.PI * 2)
    rctx.fill()
    rctx.restore()
  })

  // 10. Strong edge dirt & ambient occlusion along back parapet base (Z = -10.8)
  const parapetPy = wzToPy(-10.8)
  const pAo = actx.createLinearGradient(0, parapetPy - 4, 0, parapetPy + 42)
  pAo.addColorStop(0, 'rgb(76,76,76)')
  pAo.addColorStop(0.45, 'rgb(155,155,155)')
  pAo.addColorStop(1, 'rgb(245,245,245)')
  actx.fillStyle = pAo
  actx.fillRect(0, Math.max(0, parapetPy - 4), W, 46)
  const pDirt = cctx.createLinearGradient(0, parapetPy - 4, 0, parapetPy + 38)
  pDirt.addColorStop(0, 'rgba(10,12,16,0.72)')
  pDirt.addColorStop(1, 'rgba(10,12,16,0)')
  cctx.fillStyle = pDirt
  cctx.fillRect(0, Math.max(0, parapetPy - 4), W, 42)

  // 11. 7 right-sized, fractal-contoured irregular rain puddles (~15% visible coverage!)
  // Exported BOTH into roughnessMap (0.04 water / 0.42 damp rim / 0.90 dry) AND crisp puddleMask!
  const drawIrregularPuddle = (wx, wz, rxMeters, rzMeters, rot, seed) => {
    const cx = wxToPx(wx)
    const cy = wzToPy(wz)
    const rx = (rxMeters / DECK_W) * W
    const ry = (rzMeters / DECK_D) * H

    const traceFractalBlob = (ctx, scale = 1.0) => {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(rot)
      ctx.scale(scale, (ry / rx) * scale)
      ctx.beginPath()
      const pts = 40
      for (let i = 0; i <= pts; i += 1) {
        const ang = (i / pts) * Math.PI * 2
        const wobble =
          1.0 +
          0.19 * Math.sin(ang * 2 + seed) +
          0.14 * Math.cos(ang * 3 - seed * 1.4) +
          0.09 * Math.sin(ang * 5 + seed * 2.1) +
          0.05 * Math.cos(ang * 7 - seed * 0.7)
        const px = Math.cos(ang) * rx * wobble
        const py = Math.sin(ang) * rx * wobble
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.restore()
    }

    // Wet darkened concrete base & capillary damp halo (outside puddle edge)
    traceFractalBlob(cctx, 1.30)
    cctx.fillStyle = 'rgba(9,12,18,0.44)'
    cctx.fill()
    traceFractalBlob(cctx, 1.02)
    cctx.fillStyle = 'rgba(7,10,16,0.58)'
    cctx.fill()

    // Damp rim roughness (0.38..0.52) transitioning smoothly into dry matte concrete (0.90)
    traceFractalBlob(rctx, 1.32)
    rctx.fillStyle = 'rgba(116,116,116,0.78)'
    rctx.fill()
    traceFractalBlob(rctx, 1.0)
    rctx.fillStyle = 'rgb(14,14,14)' // calm rainwater roughness ~0.055
    rctx.fill()

    // Flatten concrete bump strictly inside standing water (real puddles self-level!)
    traceFractalBlob(bctx, 0.96)
    bctx.fillStyle = 'rgb(128,128,128)'
    bctx.fill()

    // Crisp feathered puddle reflection mask (drives MeshReflectorMaterial alphaMap!)
    mctx.save()
    mctx.filter = 'blur(2.2px)'
    traceFractalBlob(mctx, 0.97)
    mctx.fillStyle = '#ffffff'
    mctx.fill()
    mctx.restore()
  }

  // Exact world-space puddle placement reflecting nearby neon signs, vending cans, kiosk & skyline
  drawIrregularPuddle(0.6, -2.5, 2.3, 1.12, -0.18, 1.2)   // center-front: sunset sky + DEV.LAB
  drawIrregularPuddle(6.1, -4.3, 1.9, 0.98, 0.24, 2.8)    // vending machine: coral/cyan cans
  drawIrregularPuddle(2.9, -6.0, 1.7, 0.80, -0.12, 4.1)   // ANIME 129+: cool cyan billboard
  drawIrregularPuddle(-4.3, -2.4, 1.55, 0.84, 0.16, 5.4)  // kiosk doorway: warm amber light
  drawIrregularPuddle(1.3, -4.5, 1.15, 0.56, 0.06, 6.7)   // feeding linear drainage trench
  drawIrregularPuddle(-1.5, -8.3, 1.95, 0.62, 0.03, 7.9)  // parapet gutter: skyline & beacons
  drawIrregularPuddle(8.6, -6.9, 1.35, 0.72, -0.22, 9.1)  // water tank corner pool

  // Small dry island pebbles poking through one puddle edge for lived-in imperfection
  const islandX = wxToPx(1.1)
  const islandY = wzToPy(-2.1)
  mctx.fillStyle = '#000000'
  mctx.beginPath()
  mctx.ellipse(islandX, islandY, 11, 5.5, -0.3, 0, Math.PI * 2)
  mctx.fill()

  const normalC = heightCanvasToNormalCanvas(bumpC, 2.15)
  const aoTex = finalizeTexture(aoC, { clamp: true })
  aoTex.channel = 0 // Three.js r152+ uses channel 1 (uv1) by default; pin to primary uv channel 0

  return {
    map: finalizeTexture(colorC, { color: true, clamp: true }),
    bumpMap: finalizeTexture(bumpC, { clamp: true }),
    normalMap: finalizeTexture(normalC, { clamp: true }),
    roughnessMap: finalizeTexture(roughC, { clamp: true }),
    aoMap: aoTex,
    puddleMask: finalizeTexture(maskC, { clamp: true }),
  }
}

/**
 * Seamless 256x256 water ripple distortion/normal map scrolled across puddle reflections.
 */
export function createPuddleRippleNormalMap() {
  const size = 256
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const data = img.data

  for (let y = 0; y < size; y += 1) {
    const v = (y / size) * Math.PI * 2
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * Math.PI * 2
      // Multi-directional periodic waves tile seamlessly with zero seam line
      const h =
        0.5 +
        0.16 * Math.sin(u * 3 + v * 2) +
        0.12 * Math.cos(u * 5 - v * 4) +
        0.09 * Math.sin(u * 7 + v * 6) +
        0.07 * Math.cos(u * 2 - v * 9)
      const val = Math.max(0, Math.min(255, Math.round(h * 255)))
      const idx = (y * size + x) * 4
      data[idx] = val
      data[idx + 1] = val
      data[idx + 2] = val
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const normalC = heightCanvasToNormalCanvas(c, 1.4)
  return finalizeTexture(normalC, { repeat: [6, 4] })
}

export const createTarGravelMaps = createRooftopConcreteMaps

/**
 * Weathered brutalist precast concrete panels with form-tie holes, vertical rain streaks,
 * rust drainage bleeding, normal map, and roughness map.
 */
export function createWallPanelMaps() {
  const size = 512
  const rand = makeRng(33921)
  const colorC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  ;[colorC, bumpC, roughC].forEach((c) => {
    c.width = size
    c.height = size
  })
  const cctx = colorC.getContext('2d')
  const bctx = bumpC.getContext('2d')
  const rctx = roughC.getContext('2d')

  cctx.fillStyle = '#202836'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)
  rctx.fillStyle = 'rgb(212,212,212)'
  rctx.fillRect(0, 0, size, size)

  // Brutalist concrete pitting & tonal mottle
  for (let i = 0; i < 6200; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const s = 1 + rand() * 3
    const d = Math.floor((rand() - 0.5) * 24)
    cctx.fillStyle = `rgb(${32 + d},${40 + d},${54 + d})`
    cctx.fillRect(x, y, s, s)
    const bv = Math.max(0, Math.min(255, 128 + d * 2.5))
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, s, s)
  }

  // Vertical rain-streak stains + oxidized rust bleeding under panel ledges
  for (let i = 0; i < 95; i += 1) {
    const x = rand() * size
    const len = 48 + rand() * 240
    const isRust = rand() > 0.78
    const g = cctx.createLinearGradient(x, 0, x, len)
    if (isRust) {
      g.addColorStop(0, `rgba(98,48,30,${0.2 + rand() * 0.25})`)
      g.addColorStop(1, 'rgba(98,48,30,0)')
    } else {
      g.addColorStop(0, `rgba(7,11,18,${0.24 + rand() * 0.28})`)
      g.addColorStop(1, 'rgba(7,11,18,0)')
    }
    cctx.fillStyle = g
    cctx.fillRect(x, 0, 1.5 + rand() * 3.5, len)

    if (!isRust) {
      const rg = rctx.createLinearGradient(x, 0, x, len)
      rg.addColorStop(0, 'rgba(115,115,115,0.65)')
      rg.addColorStop(1, 'rgba(212,212,212,0)')
      rctx.fillStyle = rg
      rctx.fillRect(x, 0, 2 + rand() * 3, len)
    }
  }

  // Precast panel seams + form-tie recesses
  cctx.strokeStyle = 'rgba(7,11,18,0.82)'
  cctx.lineWidth = 3
  bctx.strokeStyle = 'rgb(38,38,38)'
  bctx.lineWidth = 3
  for (let x = 0; x <= size; x += 128) {
    cctx.beginPath(); cctx.moveTo(x, 0); cctx.lineTo(x, size); cctx.stroke()
    bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x, size); bctx.stroke()
  }
  for (let y = 0; y <= size; y += 128) {
    cctx.beginPath(); cctx.moveTo(0, y); cctx.lineTo(size, y); cctx.stroke()
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(size, y); bctx.stroke()
    for (let x = 24; x < size; x += 128) {
      ;[x, x + 80].forEach((hx) => {
        cctx.fillStyle = 'rgba(6,10,16,0.75)'
        cctx.beginPath(); cctx.arc(hx, y + 24, 3.2, 0, Math.PI * 2); cctx.fill()
        bctx.fillStyle = 'rgb(20,20,20)'
        bctx.beginPath(); bctx.arc(hx, y + 24, 3.4, 0, Math.PI * 2); bctx.fill()
      })
    }
  }

  const normalC = heightCanvasToNormalCanvas(bumpC, 2.2)
  return {
    map: finalizeTexture(colorC, { repeat: [2, 1], color: true }),
    bumpMap: finalizeTexture(bumpC, { repeat: [2, 1] }),
    normalMap: finalizeTexture(normalC, { repeat: [2, 1] }),
    roughnessMap: finalizeTexture(roughC, { repeat: [2, 1] }),
  }
}

/**
 * Rusted & rain-streaked industrial metal panels for AC units, water tower, awning & conduits.
 */
export function createRustedMetalMaps() {
  const size = 256
  const rand = makeRng(88123)
  const colorC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  ;[colorC, bumpC, roughC].forEach((c) => {
    c.width = size
    c.height = size
  })
  const cctx = colorC.getContext('2d')
  const bctx = bumpC.getContext('2d')
  const rctx = roughC.getContext('2d')

  cctx.fillStyle = '#283447'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)
  // Damp painted steel ≈ 0.42 roughness
  rctx.fillStyle = 'rgb(108,108,108)'
  rctx.fillRect(0, 0, size, size)

  // Brushed horizontal grain
  for (let y = 0; y < size; y += 1) {
    const shift = Math.floor((rand() - 0.5) * 18)
    cctx.fillStyle = `rgb(${40 + shift},${52 + shift},${71 + Math.floor(shift * 1.1)})`
    cctx.fillRect(0, y, size, 1)
    const bv = 128 + shift * 2
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(0, y, size, 1)
  }

  // Corrugation / panel border + rivets
  cctx.strokeStyle = 'rgba(8,12,20,0.72)'
  cctx.lineWidth = 3
  cctx.strokeRect(4, 4, size - 8, size - 8)
  bctx.strokeStyle = 'rgb(52,52,52)'
  bctx.lineWidth = 3
  bctx.strokeRect(4, 4, size - 8, size - 8)

  for (let i = 16; i < size - 8; i += 44) {
    ;[[i, 12], [i, size - 12], [12, i], [size - 12, i]].forEach(([rx, ry]) => {
      cctx.fillStyle = 'rgba(155,175,205,0.34)'
      cctx.beginPath(); cctx.arc(rx, ry, 2.2, 0, Math.PI * 2); cctx.fill()
      bctx.fillStyle = 'rgb(218,218,218)'
      bctx.beginPath(); bctx.arc(rx, ry, 2.4, 0, Math.PI * 2); bctx.fill()
      // Subtle rust drip below top rivets
      if (ry === 12 || rand() > 0.65) {
        const rg = cctx.createLinearGradient(rx, ry, rx, ry + 34)
        rg.addColorStop(0, 'rgba(118,54,32,0.52)')
        rg.addColorStop(1, 'rgba(118,54,32,0)')
        cctx.fillStyle = rg
        cctx.fillRect(rx - 2, ry, 4, 34)
      }
    })
  }

  // Oxidized rust patches (rough matte 0.90 where rusted)
  for (let i = 0; i < 22; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const rad = 10 + rand() * 32
    const cg = cctx.createRadialGradient(x, y, 2, x, y, rad)
    cg.addColorStop(0, `rgba(${104 + Math.floor(rand() * 30)},${48 + Math.floor(rand() * 18)},28,${0.32 + rand() * 0.25})`)
    cg.addColorStop(1, 'rgba(104,48,28,0)')
    cctx.fillStyle = cg
    cctx.beginPath(); cctx.arc(x, y, rad, 0, Math.PI * 2); cctx.fill()

    const rg = rctx.createRadialGradient(x, y, 2, x, y, rad)
    rg.addColorStop(0, 'rgba(232,232,232,0.85)')
    rg.addColorStop(1, 'rgba(108,108,108,0)')
    rctx.fillStyle = rg
    rctx.beginPath(); rctx.arc(x, y, rad, 0, Math.PI * 2); rctx.fill()
  }

  const normalC = heightCanvasToNormalCanvas(bumpC, 1.9)
  return {
    map: finalizeTexture(colorC, { color: true }),
    bumpMap: finalizeTexture(bumpC),
    normalMap: finalizeTexture(normalC),
    roughnessMap: finalizeTexture(roughC),
  }
}

export const createBrushedMetalMaps = createRustedMetalMaps

/**
 * Procedural brutalist skyscraper facade textures:
 * - Weathered concrete & rusted metal panel atlas
 * - ~40% dark window grid mixing warm tungsten & cool fluorescent interiors
 */
export function createBrutalistFacadeMaps() {
  const w = 512
  const h = 1024
  const rand = makeRng(77411)

  const colorC = document.createElement('canvas')
  const emissiveC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  ;[colorC, emissiveC, roughC].forEach((c) => {
    c.width = w
    c.height = h
  })

  const cctx = colorC.getContext('2d')
  const ectx = emissiveC.getContext('2d')
  const rctx = roughC.getContext('2d')

  cctx.fillStyle = '#1d2430'
  cctx.fillRect(0, 0, w, h)
  ectx.fillStyle = '#000000'
  ectx.fillRect(0, 0, w, h)
  // Brutalist concrete spandrels rough (0.85)
  rctx.fillStyle = 'rgb(218,218,218)'
  rctx.fillRect(0, 0, w, h)

  // Concrete aggregate speckle & vertical rain-grime streaks
  for (let i = 0; i < 6000; i += 1) {
    const x = rand() * w
    const y = rand() * h
    const d = Math.floor((rand() - 0.5) * 18)
    cctx.fillStyle = `rgb(${29 + d},${36 + d},${48 + d})`
    cctx.fillRect(x, y, 2, 2)
  }
  for (let i = 0; i < 80; i += 1) {
    const x = rand() * w
    const len = 120 + rand() * 520
    const rust = rand() > 0.72
    const g = cctx.createLinearGradient(x, 0, x, len)
    g.addColorStop(0, rust ? 'rgba(92,46,30,0.28)' : 'rgba(6,10,16,0.34)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    cctx.fillStyle = g
    cctx.fillRect(x, 0, 2 + rand() * 6, len)
  }

  // Architectural concrete panel & rusted service bay grid
  const cols = 12
  const rows = 28
  const cw = w / cols
  const rh = h / rows

  for (let r = 0; r < rows; r += 1) {
    const isMech = r === 9 || r === 20
    const y = r * rh

    // Horizontal brutalist spandrel band
    cctx.fillStyle = isMech ? '#141922' : '#252e3d'
    cctx.fillRect(0, y, w, rh * 0.28)
    cctx.fillStyle = 'rgba(0,0,0,0.5)'
    cctx.fillRect(0, y + rh * 0.26, w, 2)

    for (let c = 0; c < cols; c += 1) {
      const x = c * cw
      if (isMech) {
        // Dark mechanical louver vents
        cctx.fillStyle = '#0e131b'
        cctx.fillRect(x + 4, y + rh * 0.34, cw - 8, rh * 0.56)
        for (let lv = 0; lv < 4; lv += 1) {
          cctx.fillStyle = '#1b2330'
          cctx.fillRect(x + 5, y + rh * (0.38 + lv * 0.12), cw - 10, 2)
        }
        continue
      }

      // Window recess pane (glossy glass ≈ 0.10 roughness)
      const wx = x + cw * 0.13
      const wy = y + rh * 0.3
      const ww = cw * 0.74
      const wh = rh * 0.56

      cctx.fillStyle = '#0c131d'
      cctx.fillRect(wx, wy, ww, wh)
      rctx.fillStyle = 'rgb(26,26,26)'
      rctx.fillRect(wx, wy, ww, wh)

      // Occasional rusted cladding panel beside windows
      if (rand() > 0.88) {
        cctx.fillStyle = 'rgba(98,50,32,0.34)'
        cctx.fillRect(x, y, cw * 0.12, rh)
      }

      // ~40% of windows stay DARK; ~60% lit with warm tungsten & cool fluorescent mix
      const isLit = rand() > 0.40
      if (isLit) {
        const toneRoll = rand()
        let baseRgb
        if (toneRoll < 0.42) baseRgb = [255, 206, 134] // warm tungsten
        else if (toneRoll < 0.68) baseRgb = [255, 168, 102] // warm amber
        else if (toneRoll < 0.93) baseRgb = [156, 218, 255] // cool fluorescent
        else baseRgb = [255, 132, 100] // subtle coral neon interior

        const intensity = 0.28 + rand() * 0.72
        const wg = ectx.createLinearGradient(0, wy, 0, wy + wh)
        wg.addColorStop(
          0,
          `rgb(${Math.round(baseRgb[0] * intensity)},${Math.round(baseRgb[1] * intensity)},${Math.round(baseRgb[2] * intensity)})`
        )
        wg.addColorStop(
          1,
          `rgb(${Math.round(baseRgb[0] * intensity * 0.42)},${Math.round(baseRgb[1] * intensity * 0.42)},${Math.round(baseRgb[2] * intensity * 0.42)})`
        )
        ectx.fillStyle = wg
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2)

        // Subtle venetian blinds / desk silhouettes inside lit rooms
        if (rand() > 0.55) {
          ectx.fillStyle = 'rgba(0,0,0,0.45)'
          ectx.fillRect(wx + 1, wy + wh * 0.68, ww * (0.35 + rand() * 0.4), wh * 0.32)
        }
        if (rand() > 0.65) {
          ectx.fillStyle = 'rgba(0,0,0,0.38)'
          for (let by = wy + 3; by < wy + wh * 0.5; by += 4) {
            ectx.fillRect(wx + 1, by, ww - 2, 1.5)
          }
        }
      }
    }
  }

  return {
    map: finalizeTexture(colorC, { color: true }),
    emissiveMap: finalizeTexture(emissiveC, { color: true }),
    roughnessMap: finalizeTexture(roughC),
  }
}

/**
 * 2x2 holographic billboard atlas for instanced skyline rooftop signs.
 */
export function createBillboardAtlasTexture() {
  const size = 512
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')

  const cells = [
    { x: 0, y: 0, bg: '#0b1322', accent: '#58c4e8', sub: '#e8a862', title: 'DELHI // 99', label: 'TRANSIT GRID' },
    { x: 256, y: 0, bg: '#181020', accent: '#d97252', sub: '#ffd180', title: 'KUSANAGI', label: 'CYBERNETICS' },
    { x: 0, y: 256, bg: '#0c1820', accent: '#5eead4', sub: '#67d5ff', title: 'NEURAL LAB', label: 'CLOUD INFRA' },
    { x: 256, y: 256, bg: '#161124', accent: '#e8b66e', sub: '#c46482', title: 'SECTOR 07', label: 'METRO RADIO' },
  ]

  cells.forEach(({ x, y, bg, accent, sub, title, label }) => {
    ctx.fillStyle = bg
    ctx.fillRect(x, y, 256, 256)
    const g = ctx.createLinearGradient(x, y, x + 256, y + 256)
    g.addColorStop(0, `${accent}33`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x, y, 256, 256)

    // Scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    for (let sy = y + 8; sy < y + 248; sy += 6) ctx.fillRect(x + 8, sy, 240, 1)

    ctx.strokeStyle = accent
    ctx.lineWidth = 6
    ctx.strokeRect(x + 12, y + 12, 232, 232)

    ctx.fillStyle = sub
    ctx.fillRect(x + 28, y + 48, 68, 6)

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 34px "Space Grotesk", sans-serif'
    ctx.fillText(title, x + 28, y + 128)

    ctx.fillStyle = accent
    ctx.font = '600 18px "JetBrains Mono", monospace'
    ctx.fillText(label, x + 28, y + 178)

    ctx.fillStyle = 'rgba(255,255,255,0.38)'
    ctx.fillRect(x + 28, y + 206, 180, 3)
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * High-resolution 512x768 Neo Delhi 2099 rooftop vending machine display front.
 */
export function createVendingDisplayTexture() {
  const w = 512
  const h = 768
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')

  // Brushed dark gunmetal inner fascia
  const bodyGrad = ctx.createLinearGradient(0, 0, w, h)
  bodyGrad.addColorStop(0, '#1c2433')
  bodyGrad.addColorStop(0.5, '#121824')
  bodyGrad.addColorStop(1, '#0b1019')
  ctx.fillStyle = bodyGrad
  ctx.fillRect(0, 0, w, h)

  // Glowing top header fascia
  const topGrad = ctx.createLinearGradient(30, 28, 482, 28)
  topGrad.addColorStop(0, '#ff6d3d')
  topGrad.addColorStop(0.52, '#ffc470')
  topGrad.addColorStop(1, '#4cd6ff')
  ctx.fillStyle = topGrad
  ctx.fillRect(30, 26, 452, 46)
  ctx.fillStyle = '#0d1320'
  ctx.font = '700 22px "JetBrains Mono", monospace'
  ctx.fillText('NEO-DELHI // DRINKS 24H', 90, 57)

  // Recessed backlit display bay with realistic overhead shelf lighting falloff
  const bayGrad = ctx.createLinearGradient(0, 88, 0, 496)
  bayGrad.addColorStop(0, '#e3edfa')
  bayGrad.addColorStop(0.5, '#b8cae3')
  bayGrad.addColorStop(1, '#849bb9')
  ctx.fillStyle = bayGrad
  ctx.fillRect(30, 88, 452, 408)

  const drinks = [
    { name: 'CHAI', c1: '#c2410c', c2: '#fb923c', hot: true },
    { name: 'MANGO', c1: '#b45309', c2: '#fcd34d', hot: false },
    { name: 'MATCHA', c1: '#0f766e', c2: '#5eead4', hot: false },
    { name: 'STORM', c1: '#1e3a8a', c2: '#60a5fa', hot: false },
    { name: 'LOTUS', c1: '#86198f', c2: '#f0abfc', hot: false },
    { name: 'CORAL', c1: '#991b1b', c2: '#f87171', hot: true },
  ]

  for (let r = 0; r < 3; r += 1) {
    const sy = 112 + r * 126
    // Shelf shadow under LED bar
    ctx.fillStyle = 'rgba(12,18,30,0.22)'
    ctx.fillRect(32, sy - 6, 448, 12)
    // Brushed shelf deck
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(34, sy + 88, 444, 14)

    for (let col = 0; col < 6; col += 1) {
      const cx = 48 + col * 71
      const d = drinks[(r * 2 + col) % drinks.length]
      const isBottle = (col + r) % 2 === 0

      // Metallic cylindrical shading gradient
      const cg = ctx.createLinearGradient(cx, sy, cx + 46, sy)
      cg.addColorStop(0, d.c1)
      cg.addColorStop(0.32, d.c2)
      cg.addColorStop(0.55, '#ffffff')
      cg.addColorStop(0.76, d.c2)
      cg.addColorStop(1, d.c1)
      ctx.fillStyle = cg

      if (isBottle) {
        ctx.fillRect(cx + 15, sy + 4, 16, 12)
        ctx.fillRect(cx + 7, sy + 16, 32, 68)
      } else {
        ctx.fillRect(cx + 5, sy + 24, 36, 60)
      }

      // Label wrap
      ctx.fillStyle = 'rgba(10,16,28,0.68)'
      ctx.fillRect(cx + 6, sy + 40, 34, 18)
      ctx.fillStyle = '#f8fafc'
      ctx.font = '700 8px "JetBrains Mono", monospace'
      ctx.fillText(d.name, cx + 9, sy + 52)

      // Specular highlight bar
      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      ctx.fillRect(cx + 11, sy + 22, 5, 58)

      // Warm (hot) / Cyan (cold) selection indicator button under each drink
      ctx.fillStyle = d.hot ? '#ff6d3d' : '#38bdf8'
      ctx.fillRect(cx + 8, sy + 104, 30, 8)
    }
  }

  // Subtle diagonal glass glare reflection
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.beginPath()
  ctx.moveTo(86, 88); ctx.lineTo(205, 88); ctx.lineTo(96, 496); ctx.lineTo(30, 496)
  ctx.closePath(); ctx.fill()

  // Price LCD readout & contactless pay badge
  ctx.fillStyle = '#070d18'
  ctx.fillRect(326, 518, 152, 44)
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 3
  ctx.strokeRect(326, 518, 152, 44)
  ctx.fillStyle = '#5eead4'
  ctx.font = '700 22px "JetBrains Mono", monospace'
  ctx.fillText('₹130 / NFC', 338, 548)

  ctx.fillStyle = '#ff6d3d'
  ctx.fillRect(36, 522, 260, 36)
  ctx.fillStyle = '#0d1320'
  ctx.font = '700 17px "JetBrains Mono", monospace'
  ctx.fillText('HOT CHAI · COLD SODA', 56, 546)

  // Recessed metallic dispenser flap slot
  ctx.fillStyle = '#060a12'
  ctx.fillRect(38, 592, 436, 134)
  ctx.strokeStyle = '#3b4e6e'
  ctx.lineWidth = 6
  ctx.strokeRect(38, 592, 436, 134)
  ctx.fillStyle = 'rgba(76,214,255,0.18)'
  ctx.fillRect(48, 602, 416, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fillRect(196, 616, 120, 6)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * High-contrast holographic glass rooftop sign texture.
 */
export function createHoloSignTexture(title, subtitle, accent = '#ff7a59', secondary = '#67d5ff') {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  ctx.clearRect(0, 0, 512, 256)
  const bg = ctx.createLinearGradient(0, 0, 512, 256)
  bg.addColorStop(0, 'rgba(10, 14, 28, 0.88)')
  bg.addColorStop(1, 'rgba(22, 18, 42, 0.62)')
  ctx.fillStyle = bg
  ctx.fillRect(10, 10, 492, 236)

  ctx.fillStyle = 'rgba(255,255,255,0.038)'
  for (let y = 14; y < 246; y += 6) {
    ctx.fillRect(10, y, 492, 1)
  }

  ctx.strokeStyle = accent
  ctx.lineWidth = 4.5
  const c = 28
  ;[
    [16, 16, 1, 1],
    [496, 16, -1, 1],
    [16, 240, 1, -1],
    [496, 240, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * c)
    ctx.lineTo(x, y)
    ctx.lineTo(x + dx * c, y)
    ctx.stroke()
  })

  ctx.fillStyle = secondary
  ctx.fillRect(42, 46, 86, 4)

  ctx.fillStyle = '#f8fafc'
  ctx.font = '700 46px "Space Grotesk", sans-serif'
  ctx.fillText(title, 42, 128)

  ctx.fillStyle = '#ffd180'
  ctx.font = '600 22px "JetBrains Mono", monospace'
  ctx.fillText(subtitle, 42, 178)

  ctx.fillStyle = 'rgba(103, 213, 255, 0.88)'
  ctx.font = '500 15px "JetBrains Mono", monospace'
  ctx.fillText('NEO-DELHI // 2099 · 28.61N 77.20E', 42, 214)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Crisp concrete rooftop helipad pad texture with subtle weathering and H markings.
 */
export function createHelipadTexture() {
  const size = 256
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')

  // Dark weathered concrete disc base
  ctx.fillStyle = '#252d3b'
  ctx.fillRect(0, 0, size, size)

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124)
  grad.addColorStop(0, 'rgba(62,74,94,0.45)')
  grad.addColorStop(1, 'rgba(18,24,34,0.72)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  // Dashed outer safety ring
  ctx.strokeStyle = 'rgba(255, 209, 128, 0.72)'
  ctx.lineWidth = 7
  ctx.setLineDash([18, 12])
  ctx.beginPath()
  ctx.arc(128, 128, 102, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  // Crisp inner aiming circle
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(128, 128, 78, 0, Math.PI * 2)
  ctx.stroke()

  // Bold painted H
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)'
  ctx.fillRect(88, 76, 18, 104)
  ctx.fillRect(150, 76, 18, 104)
  ctx.fillRect(88, 118, 80, 20)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export function disposeMapSet(mapSet) {
  if (!mapSet) return
  Object.values(mapSet).forEach((t) => {
    if (t && typeof t.dispose === 'function') t.dispose()
  })
}

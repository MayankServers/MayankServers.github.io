import * as THREE from 'three'
import animeBillboardArtUrl from '../../assets/anime-billboard-art.jpg'
import cyberBackdropUrl from '../../assets/cyber-backdrop.jpg'
import neoTowerAdUrl from '../../assets/neo-tower-ad.jpg'

export { cyberBackdropUrl, neoTowerAdUrl }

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

  // Rich weathered wet charcoal-asphalt base (varied damp roughness ~0.26..0.64)
  cctx.fillStyle = '#202232'
  cctx.fillRect(0, 0, W, H)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, W, H)
  rctx.fillStyle = 'rgb(124,124,124)'
  rctx.fillRect(0, 0, W, H)
  actx.fillStyle = 'rgb(240,240,240)'
  actx.fillRect(0, 0, W, H)
  mctx.fillStyle = '#000000'
  mctx.fillRect(0, 0, W, H)

  // 1. Concrete expansion slab grid with subtle slab-to-slab tonal variation & recessed joints
  const slabW = 96
  const slabH = 74
  for (let sy = 0; sy < H; sy += slabH) {
    for (let sx = 0; sx < W; sx += slabW) {
      const tone = Math.floor((rand() - 0.5) * 20)
      const warm = Math.floor((rand() - 0.5) * 8)
      cctx.fillStyle = `rgba(${38 + tone + warm},${40 + tone},${54 + tone - warm},0.72)`
      cctx.fillRect(sx, sy, slabW - 2, slabH - 2)

      // Varied dampness per concrete slab (0.28..0.64 roughness — authentic wet vs drier concrete slabs!)
      const rv = 72 + Math.floor(rand() * 92)
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`
      rctx.fillRect(sx, sy, slabW - 2, slabH - 2)

      // Recessed dark concrete expansion joint + AO crease
      cctx.fillStyle = 'rgba(7,8,14,0.88)'
      cctx.fillRect(sx + slabW - 2, sy, 2, slabH)
      cctx.fillRect(sx, sy + slabH - 2, slabW, 2)
      bctx.fillStyle = 'rgb(58,58,58)'
      bctx.fillRect(sx + slabW - 2, sy, 2.5, slabH)
      bctx.fillRect(sx, sy + slabH - 2, slabW, 2.5)
      actx.fillStyle = 'rgb(138,138,138)'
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
    cctx.fillStyle = 'rgba(15,17,26,0.48)'
    cctx.fillRect(xStart, sy, xWidth, sh)
    rctx.fillStyle = 'rgba(138,138,138,0.48)'
    rctx.fillRect(xStart, sy, xWidth, sh)

    // Mopped wet black bitumen lap seam (glossy ~0.22 roughness, raised height)
    cctx.fillStyle = 'rgba(6,7,12,0.92)'
    cctx.fillRect(xStart, sy + sh - 3, xWidth, 4)
    bctx.fillStyle = 'rgb(166,166,166)'
    bctx.fillRect(xStart, sy + sh - 2, xWidth, 3)
    rctx.fillStyle = 'rgb(56,56,56)'
    rctx.fillRect(xStart, sy + sh - 2, xWidth, 3)
    actx.fillStyle = 'rgb(160,160,160)'
    actx.fillRect(xStart, sy + sh - 3, xWidth, 5)
  })

  // 3. Broad organic asphalt weathering, soot, and damp sheen variation patches
  for (let i = 0; i < 84; i += 1) {
    const x = rand() * W
    const y = rand() * H
    const rad = 28 + rand() * 98
    const isDirt = rand() > 0.34
    const cg = cctx.createRadialGradient(x, y, 4, x, y, rad)
    cg.addColorStop(
      0,
      isDirt
        ? `rgba(${14 + Math.floor(rand() * 10)},${14 + Math.floor(rand() * 8)},${20 + Math.floor(rand() * 10)},0.44)`
        : 'rgba(56,58,76,0.24)'
    )
    cg.addColorStop(1, 'rgba(0,0,0,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(x, y, rad, 0, Math.PI * 2)
    cctx.fill()

    const rg = rctx.createRadialGradient(x, y, 4, x, y, rad)
    rg.addColorStop(0, isDirt ? 'rgba(178,178,178,0.42)' : 'rgba(42,42,42,0.48)')
    rg.addColorStop(1, 'rgba(112,112,112,0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(x, y, rad, 0, Math.PI * 2)
    rctx.fill()

    if (isDirt) {
      const ag = actx.createRadialGradient(x, y, 5, x, y, rad * 0.85)
      ag.addColorStop(0, 'rgba(165,165,165,0.34)')
      ag.addColorStop(1, 'rgba(240,240,240,0)')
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
    cctx.fillStyle = 'rgba(13,15,24,0.72)'
    cctx.fill()
    cctx.strokeStyle = 'rgba(6,7,12,0.88)'
    cctx.lineWidth = 2.0
    cctx.stroke()

    trace(rctx)
    rctx.fillStyle = 'rgb(142,142,142)' // slightly rougher wet cold-patch asphalt
    rctx.fill()
    rctx.strokeStyle = 'rgb(52,52,52)'
    rctx.lineWidth = 2.5
    rctx.stroke()

    trace(bctx)
    bctx.fillStyle = 'rgb(146,146,146)'
    bctx.fill()
    bctx.strokeStyle = 'rgb(176,176,176)'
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
    cctx.fillStyle = 'rgba(26,27,36,0.56)'
    cctx.fillRect(x1, y1, zw, zh)
    rctx.fillStyle = 'rgb(208,208,208)' // rougher damp gravel border
    rctx.fillRect(x1, y1, zw, zh)
    for (let i = 0; i < density; i += 1) {
      const gx = x1 + rand() * zw
      const gy = y1 + rand() * zh
      const gr = 1.0 + rand() * 1.8
      const shade = 34 + Math.floor(rand() * 44)
      cctx.fillStyle = `rgb(${shade + 2},${shade},${shade + 8})`
      cctx.fillRect(gx, gy, gr, gr * (0.7 + rand() * 0.5))
      const bv = 138 + Math.floor(rand() * 92)
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`
      bctx.fillRect(gx, gy, gr, gr)
      const av = 155 + Math.floor(rand() * 65)
      actx.fillStyle = `rgb(${av},${av},${av})`
      actx.fillRect(gx + 0.5, gy + 0.5, gr, gr)
    }
  }
  drawGravelZone(-16, -10.8, 16, -9.15, 2800)
  drawGravelZone(-11, -9.1, -6.4, -7.2, 900)
  drawGravelZone(7.8, -9.2, 12.6, -6.6, 1100)

  // 6. Fine mineral concrete aggregate noise across entire deck (tactile real micro-bump)
  for (let i = 0; i < 16000; i += 1) {
    const x = rand() * W
    const y = rand() * H
    const s = 1 + rand() * 1.6
    const delta = Math.floor((rand() - 0.5) * 24)
    cctx.fillStyle = `rgba(${34 + delta},${36 + delta},${48 + delta},0.46)`
    cctx.fillRect(x, y, s, s)
    const bv = Math.max(78, Math.min(186, 128 + delta * 2.5))
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, s, s)
  }

  // 7. Embedded weathered steel maintenance panel plates flush on deck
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
    cctx.fillStyle = '#2d3548'
    cctx.fillRect(px, py, wpx, hpx)
    cctx.strokeStyle = 'rgba(84,48,32,0.72)'
    cctx.lineWidth = 2.5
    cctx.strokeRect(px, py, wpx, hpx)
    rctx.fillStyle = 'rgb(76,76,76)' // wet brushed steel roughness ~0.30
    rctx.fillRect(px, py, wpx, hpx)
    bctx.fillStyle = 'rgb(154,154,154)'
    bctx.fillRect(px, py, wpx, hpx)
    actx.strokeStyle = 'rgb(120,120,120)'
    actx.lineWidth = 3
    actx.strokeRect(px, py, wpx, hpx)
  })

  // 8. Branching stress cracks with recessed normal & wet dark seams
  for (let i = 0; i < 36; i += 1) {
    let cx = 120 + rand() * (W - 240)
    let cy = 82 + rand() * (H - 160)
    cctx.beginPath()
    bctx.beginPath()
    rctx.beginPath()
    actx.beginPath()
    cctx.moveTo(cx, cy)
    bctx.moveTo(cx, cy)
    rctx.moveTo(cx, cy)
    actx.moveTo(cx, cy)
    for (let s = 0; s < 9; s += 1) {
      cx += (rand() - 0.5) * 40
      cy += (rand() - 0.5) * 30
      cctx.lineTo(cx, cy)
      bctx.lineTo(cx, cy)
      rctx.lineTo(cx, cy)
      actx.lineTo(cx, cy)
    }
    cctx.strokeStyle = 'rgba(5,6,12,0.88)'
    cctx.lineWidth = 1.2 + rand() * 1.1
    cctx.stroke()
    bctx.strokeStyle = 'rgb(40,40,40)'
    bctx.lineWidth = 2.0
    bctx.stroke()
    rctx.strokeStyle = 'rgb(28,28,28)' // water collects inside cracks
    rctx.lineWidth = 2.0
    rctx.stroke()
    actx.strokeStyle = 'rgb(112,112,112)'
    actx.lineWidth = 2.4
    actx.stroke()
  }

  // 9. Dark damp water-flow stains pulling visually into drainage channel locations
  ;[
    [1.6, -3.42, 3.1, 1.5],
    [5.6, -5.2, 2.7, 1.35],
    [-1.5, -7.85, 2.8, 1.3],
  ].forEach(([wx, wz, rxM, rzM]) => {
    const cx = wxToPx(wx)
    const cy = wzToPy(wz)
    const rx = (rxM / DECK_W) * W
    const ry = (rzM / DECK_D) * H
    cctx.save()
    cctx.translate(cx, cy)
    cctx.scale(1, ry / rx)
    const cg = cctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    cg.addColorStop(0, 'rgba(8,9,16,0.72)')
    cg.addColorStop(0.65, 'rgba(11,13,22,0.34)')
    cg.addColorStop(1, 'rgba(11,13,22,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(0, 0, rx, 0, Math.PI * 2)
    cctx.fill()
    cctx.restore()

    rctx.save()
    rctx.translate(cx, cy)
    rctx.scale(1, ry / rx)
    const rg = rctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    rg.addColorStop(0, 'rgba(32,32,32,0.80)')
    rg.addColorStop(1, 'rgba(112,112,112,0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(0, 0, rx, 0, Math.PI * 2)
    rctx.fill()
    rctx.restore()
  })

  // 10. Strong edge dirt & ambient occlusion along back parapet base (Z = -10.8)
  const parapetPy = wzToPy(-10.8)
  const pAo = actx.createLinearGradient(0, parapetPy - 4, 0, parapetPy + 42)
  pAo.addColorStop(0, 'rgb(74,74,74)')
  pAo.addColorStop(0.45, 'rgb(150,150,150)')
  pAo.addColorStop(1, 'rgb(240,240,240)')
  actx.fillStyle = pAo
  actx.fillRect(0, Math.max(0, parapetPy - 4), W, 46)
  const pDirt = cctx.createLinearGradient(0, parapetPy - 4, 0, parapetPy + 38)
  pDirt.addColorStop(0, 'rgba(7,8,14,0.78)')
  pDirt.addColorStop(1, 'rgba(7,8,14,0)')
  cctx.fillStyle = pDirt
  cctx.fillRect(0, Math.max(0, parapetPy - 4), W, 42)

  // 11. Large rain-slicked fractal-contoured puddles covering ~58% of the foreground & prop zones!
  // Mirror-smooth inside puddles (0.03 roughness), glossy damp halo (0.20), rougher wet concrete edges (0.45..0.68).
  const drawIrregularPuddle = (wx, wz, rxMeters, rzMeters, rot, seed, opacity = 1.0) => {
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
      const pts = 48
      for (let i = 0; i <= pts; i += 1) {
        const ang = (i / pts) * Math.PI * 2
        const wobble =
          1.0 +
          0.18 * Math.sin(ang * 2 + seed) +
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

    // Wet darkened concrete capillary halo & standing rainwater depth
    traceFractalBlob(cctx, 1.24)
    cctx.fillStyle = 'rgba(7,8,16,0.46)'
    cctx.fill()
    traceFractalBlob(cctx, 1.02)
    cctx.fillStyle = 'rgba(5,6,14,0.62)'
    cctx.fill()

    // Smooth damp rim (0.20) transitioning into mirror water (0.03)
    traceFractalBlob(rctx, 1.26)
    rctx.fillStyle = 'rgba(52,52,52,0.82)'
    rctx.fill()
    traceFractalBlob(rctx, 1.0)
    rctx.fillStyle = 'rgb(8,8,8)' // mirror-slick rainwater roughness ~0.03
    rctx.fill()

    // Flatten concrete bump inside puddles (standing water self-levels!)
    traceFractalBlob(bctx, 0.97)
    bctx.fillStyle = 'rgb(128,128,128)'
    bctx.fill()

    // Crisp feathered puddle reflection mask driving planar MeshReflectorMaterial!
    mctx.save()
    mctx.filter = 'blur(4.0px)'
    traceFractalBlob(mctx, 1.0)
    mctx.fillStyle = `rgba(255,255,255,${opacity})`
    mctx.fill()
    mctx.restore()
  }

  // Distinct broken-up organic rain puddles (~42% foreground coverage) leaving gritty wet asphalt/concrete channels visible between reflections:
  drawIrregularPuddle(-7.2, -0.6, 2.1, 1.3, -0.14, 0.8, 0.90)  // far-left foreground: hot magenta 新德里 2099
  drawIrregularPuddle(-4.6, -1.6, 1.7, 1.0, 0.22, 1.4, 0.86)   // left-mid magenta + blue
  drawIrregularPuddle(-3.1, -3.4, 1.6, 0.95, -0.18, 1.9, 0.84) // left-mid blue tower spill
  drawIrregularPuddle(-1.2, -0.4, 2.0, 1.25, -0.08, 2.5, 0.92) // bottom-center foreground: sunset orange + DEV.LAB
  drawIrregularPuddle(-0.1, -2.5, 2.1, 1.15, 0.14, 3.1, 0.90)  // mid-center: fiery orange + DEV.LAB
  drawIrregularPuddle(2.0, -1.1, 1.8, 1.05, -0.16, 3.8, 0.88)  // center-right: violet + ANIME cyan
  drawIrregularPuddle(3.8, -2.6, 1.9, 1.1, 0.12, 4.3, 0.90)    // ANIME 129+ cyan reflection pool
  drawIrregularPuddle(5.8, -1.2, 1.75, 1.05, -0.12, 4.9, 0.88) // right foreground: cyan + pink
  drawIrregularPuddle(7.6, -2.8, 2.0, 1.2, 0.20, 5.4, 0.92)    // vending machine foreground pink/cyan pool
  drawIrregularPuddle(9.0, -1.3, 1.6, 1.0, -0.22, 6.0, 0.86)   // far-right corner pink/magenta
  drawIrregularPuddle(0.6, -5.2, 2.2, 1.0, -0.06, 6.5, 0.82)   // mid-center rear: sunset + train
  drawIrregularPuddle(3.6, -6.2, 2.0, 0.95, -0.14, 7.1, 0.84)  // ANIME 129+ base pool
  drawIrregularPuddle(7.0, -5.3, 1.8, 0.95, 0.12, 7.7, 0.88)   // vending machine base spill
  drawIrregularPuddle(-1.5, -8.3, 2.2, 0.78, 0.03, 8.4, 0.78)  // parapet gutter: skyline & beacons
  drawIrregularPuddle(9.5, -7.2, 1.5, 0.85, -0.20, 9.2, 0.82)  // water tank corner pool
  drawIrregularPuddle(-5.6, -6.2, 1.6, 0.9, 0.10, 9.9, 0.80)   // kiosk doorway warm orange spill

  // Crisp rough wet concrete islands breaking up the puddles
  const islands = [
    [-2.5, 0.1, 28, 12, -0.22],
    [1.0, -0.3, 26, 11, 0.18],
    [4.4, -0.7, 24, 10, -0.15],
    [1.5, -3.5, 26, 11, 0.08],
    [-4.8, -4.1, 24, 10, 0.24],
    [6.6, -1.6, 20, 8, -0.12],
    [-0.4, -3.4, 22, 9, 0.14],
    [2.9, -2.0, 18, 8, -0.10],
  ]
  islands.forEach(([wx, wz, rxPx, ryPx, rot]) => {
    mctx.save()
    mctx.filter = 'blur(2.5px)'
    mctx.fillStyle = 'rgba(0,0,0,0.96)'
    mctx.beginPath()
    mctx.ellipse(wxToPx(wx), wzToPy(wz), rxPx, ryPx, rot, 0, Math.PI * 2)
    mctx.fill()
    mctx.restore()
  })

  // Keep areas outside puddles dark & unreflective (0 in mask) so gritty wet concrete reads strongly between puddles

  const normalC = heightCanvasToNormalCanvas(bumpC, 2.05)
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
      // Smooth horizontally elongated ripples so reflections streak like real rain puddles
      const h =
        0.5 +
        0.18 * Math.sin(u * 2 + v * 3) +
        0.14 * Math.cos(u * 3 - v * 5) +
        0.09 * Math.sin(u * 4 + v * 7) +
        0.06 * Math.cos(u * 2 - v * 9)
      const val = Math.max(0, Math.min(255, Math.round(h * 255)))
      const idx = (y * size + x) * 4
      data[idx] = val
      data[idx + 1] = val
      data[idx + 2] = val
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const normalC = heightCanvasToNormalCanvas(c, 1.35)
  return finalizeTexture(normalC, { repeat: [3, 14] })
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
 * 2x2 vivid cyberpunk holographic billboard atlas for instanced skyline rooftop signs.
 */
export function createBillboardAtlasTexture() {
  const size = 512
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')

  const cells = [
    { x: 0, y: 0, bg: '#061529', accent: '#00e5ff', sub: '#ff20c8', title: 'DELHI // 99', label: 'TRANSIT GRID' },
    { x: 256, y: 0, bg: '#1e092b', accent: '#ff20c8', sub: '#00e5ff', title: 'KUSANAGI', label: 'CYBERNETICS' },
    { x: 0, y: 256, bg: '#091130', accent: '#1677ff', sub: '#8b35ff', title: 'NEURAL LAB', label: 'CLOUD INFRA' },
    { x: 256, y: 256, bg: '#220e14', accent: '#ff762e', sub: '#ff20c8', title: 'SECTOR 07', label: 'METRO RADIO' },
  ]

  cells.forEach(({ x, y, bg, accent, sub, title, label }) => {
    ctx.fillStyle = bg
    ctx.fillRect(x, y, 256, 256)
    const g = ctx.createLinearGradient(x, y, x + 256, y + 256)
    g.addColorStop(0, `${accent}66`)
    g.addColorStop(0.55, `${sub}24`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x, y, 256, 256)

    // Scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    for (let sy = y + 6; sy < y + 250; sy += 5) ctx.fillRect(x + 8, sy, 240, 1)

    ctx.strokeStyle = accent
    ctx.lineWidth = 7
    ctx.shadowColor = accent
    ctx.shadowBlur = 14
    ctx.strokeRect(x + 12, y + 12, 232, 232)
    ctx.shadowBlur = 0

    ctx.fillStyle = sub
    ctx.fillRect(x + 28, y + 44, 78, 7)

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 34px "Space Grotesk", sans-serif'
    ctx.shadowColor = accent
    ctx.shadowBlur = 10
    ctx.fillText(title, x + 28, y + 126)
    ctx.shadowBlur = 0

    ctx.fillStyle = accent
    ctx.font = '700 18px "JetBrains Mono", monospace'
    ctx.fillText(label, x + 28, y + 174)

    ctx.fillStyle = sub
    ctx.fillRect(x + 28, y + 204, 180, 4)
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * 2x2 vertical cyberpunk neon blade sign atlas (Tokyo / Neo Delhi 2099 vertical typography).
 */
export function createVerticalNeonAtlasTexture() {
  const size = 512
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')

  const signs = [
    { x: 0, y: 0, bg: '#1e0522', color: '#ff20c8', border: '#ff52d6', chars: ['新', '都', '市', '99'] },
    { x: 256, y: 0, bg: '#04172a', color: '#00e5ff', border: '#4ef0ff', chars: ['電', '脳', '街', '07'] },
    { x: 0, y: 256, bg: '#061130', color: '#1677ff', border: '#4c9aff', chars: ['ネ', 'オ', '東', '京'] },
    { x: 256, y: 256, bg: '#180930', color: '#8b35ff', border: '#c27aff', chars: ['深', '夜', '酒', '場'] },
  ]

  signs.forEach(({ x, y, bg, color, border, chars }) => {
    ctx.fillStyle = bg
    ctx.fillRect(x, y, 256, 256)

    // Glowing inner border frame
    ctx.strokeStyle = border
    ctx.lineWidth = 10
    ctx.shadowColor = color
    ctx.shadowBlur = 18
    ctx.strokeRect(x + 18, y + 14, 220, 228)
    ctx.shadowBlur = 0

    // Accent bars
    ctx.fillStyle = color
    ctx.fillRect(x + 36, y + 28, 184, 5)
    ctx.fillRect(x + 36, y + 224, 184, 5)

    // Bold glowing vertical glyphs
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 44px "Noto Sans JP", "Space Grotesk", sans-serif'
    chars.forEach((ch, idx) => {
      const cy = y + 58 + idx * 46
      ctx.shadowColor = color
      ctx.shadowBlur = 16
      ctx.fillStyle = '#fff5ff'
      ctx.fillText(ch, x + 128, cy)
      ctx.fillStyle = border
      ctx.fillText(ch, x + 128, cy)
    })
    ctx.shadowBlur = 0
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Iconic far-left vertical hot-magenta neon sign reading 新德里 2099 (Neo Delhi 2099).
 */
export function createNeoDelhiSignTexture() {
  const w = 256
  const h = 768
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#1b0420'
  ctx.fillRect(0, 0, w, h)

  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, 'rgba(255,32,200,0.42)')
  g.addColorStop(0.5, 'rgba(139,53,255,0.22)')
  g.addColorStop(1, 'rgba(255,32,200,0.48)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // Glowing pink-magenta neon tube border
  ctx.strokeStyle = '#ff6ae0'
  ctx.lineWidth = 10
  ctx.shadowColor = '#ff20c8'
  ctx.shadowBlur = 24
  ctx.strokeRect(18, 18, w - 36, h - 36)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.strokeRect(18, 18, w - 36, h - 36)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '800 124px "Noto Sans SC", "Noto Sans JP", "Space Grotesk", sans-serif'
  const chars = ['新', '德', '里']
  chars.forEach((ch, idx) => {
    const cy = 148 + idx * 172
    ctx.shadowColor = '#ff20c8'
    ctx.shadowBlur = 28
    ctx.fillStyle = '#ff8de8'
    ctx.fillText(ch, w / 2, cy)
    ctx.shadowBlur = 8
    ctx.fillStyle = '#fff5fc'
    ctx.fillText(ch, w / 2, cy)
  })

  // Divider bar + 2099
  ctx.shadowColor = '#ff20c8'
  ctx.shadowBlur = 18
  ctx.fillStyle = '#ff40d4'
  ctx.fillRect(46, 594, w - 92, 6)
  ctx.font = '800 68px "JetBrains Mono", monospace'
  ctx.fillStyle = '#ffd6f6'
  ctx.fillText('2099', w / 2, 668)
  ctx.shadowBlur = 0

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Glowing violet-magenta vertical holographic tower advertisement screen (matches right-mid skyline tower).
 */
export function createMagentaAdTowerTexture() {
  const w = 256
  const h = 384
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4

  const paint = (img = null) => {
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#3b0aa6')
    g.addColorStop(0.5, '#c4169c')
    g.addColorStop(1, '#1d0748')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    if (img) {
      ctx.drawImage(img, 0, 0, w, h)
      const tint = ctx.createLinearGradient(0, h * 0.65, 0, h)
      tint.addColorStop(0, 'rgba(30,6,60,0)')
      tint.addColorStop(1, 'rgba(18,4,40,0.82)')
      ctx.fillStyle = tint
      ctx.fillRect(0, h * 0.65, w, h * 0.35)
    }

    // Fine scanlines & crisp magenta border
    ctx.fillStyle = 'rgba(0,0,0,0.14)'
    for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 1.5)
    ctx.strokeStyle = '#ff72e4'
    ctx.lineWidth = 6
    ctx.strokeRect(4, 4, w - 8, h - 8)

    tex.needsUpdate = true
  }

  paint(null)
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => paint(img)
  img.src = neoTowerAdUrl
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
  topGrad.addColorStop(0, '#ff20c8')
  topGrad.addColorStop(0.52, '#ff762e')
  topGrad.addColorStop(1, '#00e5ff')
  ctx.fillStyle = topGrad
  ctx.fillRect(30, 26, 452, 46)
  ctx.fillStyle = '#0d1320'
  ctx.font = '700 22px "JetBrains Mono", monospace'
  ctx.fillText('DRINKS ドリンク 24H', 100, 57)

  // Recessed backlit display bay with realistic overhead shelf lighting falloff
  const bayGrad = ctx.createLinearGradient(0, 88, 0, 496)
  bayGrad.addColorStop(0, '#f0f7ff')
  bayGrad.addColorStop(0.5, '#cce4ff')
  bayGrad.addColorStop(1, '#9cc4f0')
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
    ctx.fillStyle = 'rgba(12,18,30,0.22)'
    ctx.fillRect(32, sy - 6, 448, 12)
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(34, sy + 88, 444, 14)

    for (let col = 0; col < 6; col += 1) {
      const cx = 48 + col * 71
      const d = drinks[(r * 2 + col) % drinks.length]
      const isBottle = (col + r) % 2 === 0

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

      ctx.fillStyle = 'rgba(10,16,28,0.68)'
      ctx.fillRect(cx + 6, sy + 40, 34, 18)
      ctx.fillStyle = '#f8fafc'
      ctx.font = '700 8px "JetBrains Mono", monospace'
      ctx.fillText(d.name, cx + 9, sy + 52)

      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      ctx.fillRect(cx + 11, sy + 22, 5, 58)

      ctx.fillStyle = d.hot ? '#ff762e' : '#00e5ff'
      ctx.fillRect(cx + 8, sy + 104, 30, 8)
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.beginPath()
  ctx.moveTo(86, 88); ctx.lineTo(205, 88); ctx.lineTo(96, 496); ctx.lineTo(30, 496)
  ctx.closePath(); ctx.fill()

  ctx.fillStyle = '#070d18'
  ctx.fillRect(326, 518, 152, 44)
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 3
  ctx.strokeRect(326, 518, 152, 44)
  ctx.fillStyle = '#00e5ff'
  ctx.font = '700 22px "JetBrains Mono", monospace'
  ctx.fillText('₹130 / NFC', 338, 548)

  ctx.fillStyle = '#ff20c8'
  ctx.fillRect(36, 522, 260, 36)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 17px "JetBrains Mono", monospace'
  ctx.fillText('HOT CHAI · COLD SODA', 56, 546)

  ctx.fillStyle = '#060a12'
  ctx.fillRect(38, 592, 436, 134)
  ctx.strokeStyle = '#3b4e6e'
  ctx.lineWidth = 6
  ctx.strokeRect(38, 592, 436, 134)
  ctx.fillStyle = 'rgba(0,229,255,0.22)'
  ctx.fillRect(48, 602, 416, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(196, 616, 120, 6)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * High-contrast holographic glass rooftop billboard texture.
 * Supports specialized hero variants for DEV.LAB (warm orange) and ANIME 129+ (bright cyan + magenta + anime art).
 */
export function createHoloSignTexture(title, subtitle, accent = '#ff762e', secondary = '#00e5ff', variant = 'default') {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 384
  const ctx = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4

  const paintBase = (artImg = null) => {
    ctx.clearRect(0, 0, 768, 384)

    if (variant === 'anime') {
      // Bright cyan holographic display with hot magenta accents + anime character portrait on the right half
      const bg = ctx.createLinearGradient(0, 0, 768, 384)
      bg.addColorStop(0, 'rgba(4, 24, 52, 0.94)')
      bg.addColorStop(0.55, 'rgba(10, 32, 74, 0.92)')
      bg.addColorStop(1, 'rgba(32, 12, 62, 0.94)')
      ctx.fillStyle = bg
      ctx.fillRect(10, 10, 748, 364)

      if (artImg) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(318, 16, 434, 352)
        ctx.clip()
        // Cover-fit portrait slightly right-weighted
        const imgAspect = artImg.width / Math.max(1, artImg.height)
        const boxW = 460
        const boxH = 360
        let drawW = boxW
        let drawH = boxW / imgAspect
        if (drawH < boxH) {
          drawH = boxH
          drawW = boxH * imgAspect
        }
        ctx.drawImage(artImg, 318 + (boxW - drawW) * 0.42, 12 + (boxH - drawH) * 0.45, drawW, drawH)
        ctx.restore()

        // Smooth cyan/indigo left-fade mask so typography reads razor-sharp
        const fade = ctx.createLinearGradient(300, 0, 500, 0)
        fade.addColorStop(0, 'rgba(5, 22, 54, 0.98)')
        fade.addColorStop(0.45, 'rgba(6, 26, 62, 0.65)')
        fade.addColorStop(1, 'rgba(6, 26, 62, 0.0)')
        ctx.fillStyle = fade
        ctx.fillRect(298, 14, 210, 356)
      }

      // Subtle magenta ambient rim wash in lower-right & top corner
      const magWash = ctx.createRadialGradient(710, 320, 10, 710, 320, 260)
      magWash.addColorStop(0, 'rgba(255, 32, 200, 0.34)')
      magWash.addColorStop(1, 'rgba(255, 32, 200, 0)')
      ctx.fillStyle = magWash
      ctx.fillRect(10, 10, 748, 364)

      // Subtle electric cyan glow wash on left (preserves deep navy-blue contrast)
      const cyanWash = ctx.createRadialGradient(140, 160, 10, 140, 160, 320)
      cyanWash.addColorStop(0, 'rgba(0, 229, 255, 0.14)')
      cyanWash.addColorStop(1, 'rgba(0, 229, 255, 0)')
      ctx.fillStyle = cyanWash
      ctx.fillRect(10, 10, 748, 364)

      // Fine scanlines
      ctx.fillStyle = 'rgba(0, 229, 255, 0.06)'
      for (let y = 14; y < 370; y += 6) ctx.fillRect(12, y, 744, 1.2)

      // Sleek thin electric-cyan HUD frame matching reference
      ctx.strokeStyle = '#00d8ff'
      ctx.lineWidth = 4
      ctx.shadowColor = '#00e5ff'
      ctx.shadowBlur = 12
      ctx.strokeRect(12, 12, 744, 360)
      ctx.shadowBlur = 0

      // Crisp subtle corner ticks
      ctx.strokeStyle = '#7cf0ff'
      ctx.lineWidth = 3
      const br = 24
      ;[[22, 22, 1, 1], [746, 22, -1, 1], [22, 362, 1, -1], [746, 362, -1, -1]].forEach(([bx, by, dx, dy]) => {
        ctx.beginPath()
        ctx.moveTo(bx, by + dy * br)
        ctx.lineTo(bx, by)
        ctx.lineTo(bx + dx * br, by)
        ctx.stroke()
      })

      // Crisp holographic typography (matching reference 3 lines)
      ctx.textAlign = 'left'
      ctx.fillStyle = '#f2feff'
      ctx.shadowColor = '#00e5ff'
      ctx.shadowBlur = 14
      ctx.font = '800 58px "Space Grotesk", sans-serif'
      ctx.fillText(title, 52, 168)
      ctx.shadowBlur = 0

      ctx.fillStyle = '#a6f4ff'
      ctx.font = '700 28px "JetBrains Mono", monospace'
      ctx.fillText(subtitle, 52, 224)

      ctx.fillStyle = '#7ee8ff'
      ctx.font = '600 19px "JetBrains Mono", monospace'
      ctx.fillText('WATCH · ENJOY · RELAX', 52, 268)
      tex.needsUpdate = true
      return
    }

    if (variant === 'devlab') {
      // Sleek dark charcoal industrial digital billboard with razor-thin warm orange border (matches reference!)
      const bg = ctx.createLinearGradient(0, 0, 768, 384)
      bg.addColorStop(0, 'rgba(10, 11, 18, 0.96)')
      bg.addColorStop(0.55, 'rgba(14, 12, 18, 0.95)')
      bg.addColorStop(1, 'rgba(10, 9, 16, 0.96)')
      ctx.fillStyle = bg
      ctx.fillRect(10, 10, 748, 364)

      const orangeWash = ctx.createRadialGradient(220, 175, 20, 220, 175, 340)
      orangeWash.addColorStop(0, 'rgba(255, 118, 46, 0.08)')
      orangeWash.addColorStop(0.7, 'rgba(255, 76, 26, 0.02)')
      orangeWash.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = orangeWash
      ctx.fillRect(10, 10, 748, 364)

      // Fine horizontal scanlines
      ctx.fillStyle = 'rgba(255, 175, 120, 0.045)'
      for (let y = 14; y < 370; y += 6) ctx.fillRect(12, y, 744, 1.2)

      // Razor-thin glowing warm-orange border
      ctx.strokeStyle = '#ff762e'
      ctx.lineWidth = 4
      ctx.shadowColor = '#ff762e'
      ctx.shadowBlur = 14
      ctx.strokeRect(14, 14, 740, 356)
      ctx.shadowBlur = 0

      ctx.strokeStyle = '#ffb86c'
      ctx.lineWidth = 2.5
      const br = 24
      ;[[24, 24, 1, 1], [744, 24, -1, 1], [24, 360, 1, -1], [744, 360, -1, -1]].forEach(([bx, by, dx, dy]) => {
        ctx.beginPath()
        ctx.moveTo(bx, by + dy * br)
        ctx.lineTo(bx, by)
        ctx.lineTo(bx + dx * br, by)
        ctx.stroke()
      })

      ctx.textAlign = 'left'
      ctx.fillStyle = '#ffeedf'
      ctx.shadowColor = '#ff762e'
      ctx.shadowBlur = 14
      ctx.font = '800 72px "Space Grotesk", sans-serif'
      ctx.fillText(title, 62, 162)
      ctx.shadowBlur = 0

      ctx.fillStyle = '#ffb05e'
      ctx.font = '700 31px "JetBrains Mono", monospace'
      ctx.fillText(subtitle, 62, 232)

      ctx.fillStyle = 'rgba(255, 226, 200, 0.90)'
      ctx.font = '600 24px "JetBrains Mono", monospace'
      ctx.fillText('BUILD · CODE · INNOVATE', 62, 286)
      tex.needsUpdate = true
      return
    }

    // Default cyberpunk sign fallback
    const bg = ctx.createLinearGradient(0, 0, 768, 384)
    bg.addColorStop(0, 'rgba(10, 14, 32, 0.92)')
    bg.addColorStop(1, 'rgba(24, 12, 46, 0.86)')
    ctx.fillStyle = bg
    ctx.fillRect(10, 10, 748, 364)

    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    for (let y = 14; y < 370; y += 6) ctx.fillRect(10, y, 748, 1.5)

    ctx.strokeStyle = accent
    ctx.lineWidth = 6
    ctx.strokeRect(18, 18, 732, 348)

    ctx.fillStyle = secondary
    ctx.fillRect(54, 62, 120, 6)
    ctx.fillStyle = '#f8fafc'
    ctx.font = '700 66px "Space Grotesk", sans-serif'
    ctx.fillText(title, 54, 178)
    ctx.fillStyle = accent
    ctx.font = '600 30px "JetBrains Mono", monospace'
    ctx.fillText(subtitle, 54, 248)
    ctx.fillStyle = 'rgba(0, 229, 255, 0.9)'
    ctx.font = '500 20px "JetBrains Mono", monospace'
    ctx.fillText('NEO-DELHI // 2099 · 28.61N 77.20E', 54, 304)
    tex.needsUpdate = true
  }

  paintBase(null)

  if (variant === 'anime') {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => paintBase(img)
    img.src = animeBillboardArtUrl
  }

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

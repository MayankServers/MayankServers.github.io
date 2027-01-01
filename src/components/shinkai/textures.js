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
 * Detailed procedural PBR tar-and-gravel rooftop membrane:
 * - Layered bitumen base with rolled felt overlap seams and hot-tar patch repairs
 * - Multi-tone crushed gravel ballast aggregate (~18k micro pebbles) with crisp Sobel normals
 * - Roughness map calibrated to material.roughness = 1.0:
 *   coarse gravel ≈ rgb(215–238) -> 0.84–0.93 roughness,
 *   damp tar seams ≈ rgb(118–148) -> 0.46–0.58 roughness,
 *   rain puddles ≈ rgb(10–18) -> 0.04–0.07 roughness for crisp neon & vending reflections.
 */
export function createRooftopConcreteMaps() {
  const size = 512
  const rand = makeRng(104729)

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

  // Deep tar-bitumen base
  cctx.fillStyle = '#151b26'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(118,118,118)'
  bctx.fillRect(0, 0, size, size)
  // Base damp tar-gravel roughness ≈ 0.82
  rctx.fillStyle = 'rgb(210,210,210)'
  rctx.fillRect(0, 0, size, size)

  // Rolled bitumen membrane sheets (subtle horizontal lap seams)
  const sheetH = 128
  for (let y = 0; y < size; y += sheetH) {
    const shade = (rand() - 0.5) * 10
    cctx.fillStyle = `rgba(${26 + shade},${33 + shade},${45 + shade},0.48)`
    cctx.fillRect(0, y, size, sheetH - 4)

    // Raised tarred lap-seam bead
    const sg = cctx.createLinearGradient(0, y + sheetH - 6, 0, y + sheetH + 2)
    sg.addColorStop(0, 'rgba(6,8,14,0.85)')
    sg.addColorStop(0.5, 'rgba(18,22,32,0.92)')
    sg.addColorStop(1, 'rgba(65,78,98,0.2)')
    cctx.fillStyle = sg
    cctx.fillRect(0, y + sheetH - 6, size, 8)

    bctx.fillStyle = 'rgb(162,162,162)'
    bctx.fillRect(0, y + sheetH - 5, size, 5)
    bctx.fillStyle = 'rgb(64,64,64)'
    bctx.fillRect(0, y + sheetH, size, 2)

    // Tarred overlap is glossier than surrounding gravel
    rctx.fillStyle = 'rgb(96,96,96)'
    rctx.fillRect(0, y + sheetH - 5, size, 6)
  }

  // Broad damp oil/moisture & soot weathering patches
  for (let i = 0; i < 34; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const rad = 24 + rand() * 78
    const dark = rand() > 0.38
    const cg = cctx.createRadialGradient(x, y, 4, x, y, rad)
    cg.addColorStop(0, dark ? 'rgba(7,10,16,0.42)' : 'rgba(42,50,64,0.22)')
    cg.addColorStop(1, 'rgba(0,0,0,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(x, y, rad, 0, Math.PI * 2)
    cctx.fill()

    const rg = rctx.createRadialGradient(x, y, 4, x, y, rad)
    rg.addColorStop(0, dark ? 'rgba(116,116,116,0.52)' : 'rgba(232,232,232,0.34)')
    rg.addColorStop(1, 'rgba(210,210,210,0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(x, y, rad, 0, Math.PI * 2)
    rctx.fill()
  }

  // Dense crushed tar-and-gravel ballast aggregate (multi-tone pebbles)
  const pebbleTones = [
    [32, 39, 51],
    [46, 53, 66],
    [58, 63, 74],
    [22, 27, 36],
    [54, 48, 44], // occasional warm basalt/ochre chip
    [68, 76, 88],
  ]
  for (let i = 0; i < 16500; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const rad = 0.8 + rand() * 1.9
    const tone = pebbleTones[Math.floor(rand() * pebbleTones.length)]
    const jitter = Math.floor((rand() - 0.5) * 18)
    const r = Math.max(8, Math.min(125, tone[0] + jitter))
    const g = Math.max(10, Math.min(130, tone[1] + jitter))
    const b = Math.max(14, Math.min(142, tone[2] + jitter))
    cctx.fillStyle = `rgb(${r},${g},${b})`
    cctx.fillRect(x, y, rad * (0.85 + rand() * 0.65), rad * (0.8 + rand() * 0.6))

    const bv = Math.max(24, Math.min(248, 128 + jitter * 2 + Math.floor(rand() * 58)))
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, rad, rad)

    const rv = Math.max(170, Math.min(246, 214 + Math.floor((rand() - 0.45) * 44)))
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`
    rctx.fillRect(x, y, rad, rad)
  }

  // Hot-mopped asphalt/tar repair patches (smoother, darker, slightly reflective)
  for (let i = 0; i < 9; i += 1) {
    const px = rand() * (size - 80) + 10
    const py = rand() * (size - 60) + 10
    const pw = 28 + rand() * 64
    const ph = 18 + rand() * 44
    cctx.fillStyle = 'rgba(10,13,20,0.68)'
    cctx.fillRect(px, py, pw, ph)
    cctx.strokeStyle = 'rgba(4,6,10,0.85)'
    cctx.lineWidth = 2
    cctx.strokeRect(px, py, pw, ph)

    bctx.fillStyle = 'rgb(112,112,112)'
    bctx.fillRect(px, py, pw, ph)
    rctx.fillStyle = 'rgb(108,108,108)'
    rctx.fillRect(px, py, pw, ph)
  }

  // Subtle concrete/expansion grid joints underlying the roof deck
  const step = 128
  for (let p = 0; p <= size; p += step) {
    cctx.strokeStyle = 'rgba(6,9,14,0.82)'
    cctx.lineWidth = 2.6
    cctx.beginPath(); cctx.moveTo(p, 0); cctx.lineTo(p, size); cctx.stroke()

    cctx.strokeStyle = 'rgba(84,102,130,0.16)'
    cctx.lineWidth = 1
    cctx.beginPath(); cctx.moveTo(p + 2.5, 0); cctx.lineTo(p + 2.5, size); cctx.stroke()

    bctx.strokeStyle = 'rgb(30,30,30)'
    bctx.lineWidth = 3
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, size); bctx.stroke()

    rctx.strokeStyle = 'rgb(142,142,142)'
    rctx.lineWidth = 3
    rctx.beginPath(); rctx.moveTo(p, 0); rctx.lineTo(p, size); rctx.stroke()
  }

  // Glossy black tar crack sealant lines
  for (let i = 0; i < 16; i += 1) {
    let cx = rand() * size
    let cy = rand() * size
    cctx.beginPath()
    bctx.beginPath()
    rctx.beginPath()
    cctx.moveTo(cx, cy); bctx.moveTo(cx, cy); rctx.moveTo(cx, cy)
    for (let s = 0; s < 6; s += 1) {
      cx += (rand() - 0.5) * 38
      cy += (rand() - 0.5) * 34
      cctx.lineTo(cx, cy); bctx.lineTo(cx, cy); rctx.lineTo(cx, cy)
    }
    cctx.strokeStyle = 'rgba(5,7,11,0.82)'; cctx.lineWidth = 2.0; cctx.stroke()
    bctx.strokeStyle = 'rgb(82,82,82)'; bctx.lineWidth = 2.2; bctx.stroke()
    rctx.strokeStyle = 'rgb(52,52,52)'; rctx.lineWidth = 2.6; rctx.stroke()
  }

  // Organic rain puddles positioned to catch vending machine, streetlamp, and city neon reflections
  const puddles = [
    { x: 256, y: 248, rx: 162, ry: 78 },
    { x: 132, y: 318, rx: 108, ry: 58 },
    { x: 382, y: 292, rx: 122, ry: 58 }, // right side catches vending machine coral/cyan glow
    { x: 344, y: 340, rx: 94, ry: 42 },
    { x: 270, y: 392, rx: 136, ry: 52 },
    { x: 312, y: 152, rx: 104, ry: 46 },
    { x: 148, y: 170, rx: 88, ry: 40 },
    { x: 424, y: 204, rx: 82, ry: 42 },
    { x: 96, y: 230, rx: 76, ry: 36 },
  ]
  puddles.forEach(({ x, y, rx, ry }) => {
    const rg = rctx.createRadialGradient(x, y, rx * 0.14, x, y, rx)
    rg.addColorStop(0, 'rgb(10,10,10)')
    rg.addColorStop(0.56, 'rgb(14,14,14)')
    rg.addColorStop(0.80, 'rgb(72,72,72)')
    rg.addColorStop(1, 'rgba(210,210,210,0)')

    const bg = bctx.createRadialGradient(x, y, rx * 0.2, x, y, rx)
    bg.addColorStop(0, 'rgb(128,128,128)')
    bg.addColorStop(0.76, 'rgb(128,128,128)')
    bg.addColorStop(1, 'rgba(128,128,128,0)')

    const cg = cctx.createRadialGradient(x, y, rx * 0.14, x, y, rx)
    cg.addColorStop(0, 'rgba(7,12,21,0.68)')
    cg.addColorStop(0.72, 'rgba(11,17,28,0.40)')
    cg.addColorStop(1, 'rgba(11,17,28,0)')

    ;[
      [rctx, rg],
      [bctx, bg],
      [cctx, cg],
    ].forEach(([ctx, grad]) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(1, ry / rx)
      ctx.beginPath()
      ctx.arc(0, 0, rx, 0, Math.PI * 2)
      ctx.fillStyle = grad
      ctx.fill()
      ctx.restore()
    })
  })

  const normalC = heightCanvasToNormalCanvas(bumpC, 2.35)
  return {
    map: finalizeTexture(colorC, { repeat: [2, 1.2], color: true }),
    bumpMap: finalizeTexture(bumpC, { repeat: [2, 1.2] }),
    normalMap: finalizeTexture(normalC, { repeat: [2, 1.2] }),
    roughnessMap: finalizeTexture(roughC, { repeat: [2, 1.2] }),
  }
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
    { x: 0, y: 0, bg: '#0c1626', accent: '#67d5ff', sub: '#ffd180', title: 'SYNC // 24', label: 'EDGE NETWORK' },
    { x: 256, y: 0, bg: '#161124', accent: '#ff7a59', sub: '#ffd180', title: 'NOCTURNE', label: 'RAMEN · OPEN' },
    { x: 0, y: 256, bg: '#0a1c24', accent: '#5eead4', sub: '#67d5ff', title: 'OPTIC LAB', label: 'CLOUD SYSTEMS' },
    { x: 256, y: 256, bg: '#1a1521', accent: '#ffd180', sub: '#ff7a59', title: 'DEL // 28N', label: 'NIGHT RADIO' },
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
 * Rich Shinkai-style glowing rooftop vending machine display front.
 */
export function createVendingDisplayTexture() {
  const w = 256
  const h = 384
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')

  const bodyGrad = ctx.createLinearGradient(0, 0, w, h)
  bodyGrad.addColorStop(0, '#202b3f')
  bodyGrad.addColorStop(0.5, '#151e30')
  bodyGrad.addColorStop(1, '#0e1422')
  ctx.fillStyle = bodyGrad
  ctx.fillRect(0, 0, w, h)

  const topGrad = ctx.createLinearGradient(16, 16, 240, 16)
  topGrad.addColorStop(0, '#ff7a59')
  topGrad.addColorStop(0.55, '#ffd180')
  topGrad.addColorStop(1, '#67d5ff')
  ctx.fillStyle = topGrad
  ctx.fillRect(16, 14, 224, 22)
  ctx.fillStyle = '#101829'
  ctx.font = '700 12px "JetBrains Mono", monospace'
  ctx.fillText('DUSK // DRINKS  24H', 48, 29)

  const bayGrad = ctx.createLinearGradient(0, 44, 0, 248)
  bayGrad.addColorStop(0, '#dce8fa')
  bayGrad.addColorStop(0.55, '#b6cae8')
  bayGrad.addColorStop(1, '#8ea6ca')
  ctx.fillStyle = bayGrad
  ctx.fillRect(16, 44, 224, 200)

  const palettes = [
    ['#ff7a59', '#ff9e7d'],
    ['#2b4c7e', '#67d5ff'],
    ['#d97706', '#ffd180'],
    ['#0f766e', '#5eead4'],
    ['#991b1b', '#f87171'],
    ['#334155', '#cbd5e1'],
  ]
  for (let r = 0; r < 3; r += 1) {
    const sy = 56 + r * 62
    ctx.fillStyle = '#253552'
    ctx.fillRect(18, sy + 44, 220, 6)
    for (let col = 0; col < 6; col += 1) {
      const cx = 24 + col * 35
      const [c1, c2] = palettes[(r * 3 + col) % palettes.length]
      const isBottle = (col + r) % 2 === 0
      const cg = ctx.createLinearGradient(cx, sy, cx + 22, sy)
      cg.addColorStop(0, c1)
      cg.addColorStop(0.5, c2)
      cg.addColorStop(1, c1)
      ctx.fillStyle = cg
      if (isBottle) {
        ctx.fillRect(cx + 7, sy + 2, 10, 6)
        ctx.fillRect(cx + 3, sy + 8, 18, 34)
      } else {
        ctx.fillRect(cx + 2, sy + 12, 20, 30)
      }
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.fillRect(cx + 5, sy + 18, 14, 5)
      ctx.fillStyle = 'rgba(255,255,255,0.32)'
      ctx.fillRect(cx + 4, sy + 10, 3, 30)
      ctx.fillStyle = r === 0 ? '#ff7a59' : r === 1 ? '#ffd180' : '#67d5ff'
      ctx.fillRect(cx + 5, sy + 51, 14, 4)
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.beginPath()
  ctx.moveTo(40, 44); ctx.lineTo(108, 44); ctx.lineTo(52, 244); ctx.lineTo(16, 244)
  ctx.closePath(); ctx.fill()

  ctx.fillStyle = '#0d1525'
  ctx.fillRect(166, 258, 70, 22)
  ctx.fillStyle = '#67d5ff'
  ctx.font = '600 11px "JetBrains Mono", monospace'
  ctx.fillText('¥130', 184, 273)

  ctx.fillStyle = '#ff7a59'
  ctx.fillRect(22, 260, 128, 16)
  ctx.fillStyle = '#111827'
  ctx.font = '700 9px "JetBrains Mono", monospace'
  ctx.fillText('COLD / HOT COFFEE', 32, 271)

  ctx.fillStyle = '#0a101d'
  ctx.fillRect(20, 294, 216, 68)
  ctx.strokeStyle = '#3b4e73'
  ctx.lineWidth = 3
  ctx.strokeRect(20, 294, 216, 68)
  ctx.fillStyle = 'rgba(103,213,255,0.22)'
  ctx.fillRect(24, 298, 208, 6)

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
  bg.addColorStop(0, 'rgba(10, 18, 32, 0.84)')
  bg.addColorStop(1, 'rgba(16, 26, 44, 0.56)')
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

  ctx.fillStyle = 'rgba(103, 213, 255, 0.85)'
  ctx.font = '500 15px "JetBrains Mono", monospace'
  ctx.fillText('DEL // 28.61N 77.20E', 42, 214)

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

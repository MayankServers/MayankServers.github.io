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
 * Non-repeating 1024x1024 industrial rooftop PBR membrane (albedo, normal, roughness, aoMap):
 * - Eliminates tiling repetition across the 46x26 rooftop deck (repeat: [1, 1]).
 * - Blends weathered concrete slabs, dark bitumen felt sheets, asphalt patches, cracks, dirt/AO staining,
 *   and calm irregular rain puddles (~22% coverage, roughness 0.05 inside puddles vs 0.84–0.94 dry roof).
 */
export function createRooftopConcreteMaps() {
  const size = 1024
  const rand = makeRng(104729)

  const colorC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  const aoC = document.createElement('canvas')
  ;[colorC, bumpC, roughC, aoC].forEach((c) => {
    c.width = size
    c.height = size
  })

  const cctx = colorC.getContext('2d')
  const bctx = bumpC.getContext('2d')
  const rctx = roughC.getContext('2d')
  const actx = aoC.getContext('2d')

  // Matte weathered slate-charcoal concrete/asphalt base (roughness ~0.86)
  cctx.fillStyle = '#202632'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)
  rctx.fillStyle = 'rgb(220,220,220)'
  rctx.fillRect(0, 0, size, size)
  actx.fillStyle = 'rgb(242,242,242)'
  actx.fillRect(0, 0, size, size)

  // Rolled bitumen roofing felt zones on upper/back half for multi-material realism
  for (let y = 0; y < size; y += 168) {
    const shade = Math.floor((rand() - 0.5) * 8)
    cctx.fillStyle = `rgba(${28 + shade},${33 + shade},${44 + shade},0.42)`
    cctx.fillRect(0, y, size, 162)

    // Tarred overlap seam bead
    cctx.fillStyle = 'rgba(10,12,18,0.68)'
    cctx.fillRect(0, y + 162, size, 5)
    bctx.fillStyle = 'rgb(148,148,148)'
    bctx.fillRect(0, y + 162, size, 4)
    rctx.fillStyle = 'rgb(148,148,148)'
    rctx.fillRect(0, y + 162, size, 5)
    actx.fillStyle = 'rgb(185,185,185)'
    actx.fillRect(0, y + 162, size, 6)
  }

  // Broad organic weathering clouds, damp stains, dirt accumulation, and asphalt variation
  for (let i = 0; i < 62; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const rad = 60 + rand() * 185
    const dark = rand() > 0.36
    const cg = cctx.createRadialGradient(x, y, 8, x, y, rad)
    cg.addColorStop(0, dark ? 'rgba(12,15,22,0.34)' : 'rgba(54,60,72,0.18)')
    cg.addColorStop(1, 'rgba(0,0,0,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(x, y, rad, 0, Math.PI * 2)
    cctx.fill()

    const rg = rctx.createRadialGradient(x, y, 8, x, y, rad)
    rg.addColorStop(0, dark ? 'rgba(155,155,155,0.42)' : 'rgba(238,238,238,0.32)')
    rg.addColorStop(1, 'rgba(220,220,220,0)')
    rctx.fillStyle = rg
    rctx.beginPath()
    rctx.arc(x, y, rad, 0, Math.PI * 2)
    rctx.fill()

    if (dark) {
      const ag = actx.createRadialGradient(x, y, 10, x, y, rad * 0.9)
      ag.addColorStop(0, 'rgba(175,175,175,0.32)')
      ag.addColorStop(1, 'rgba(242,242,242,0)')
      actx.fillStyle = ag
      actx.beginPath()
      actx.arc(x, y, rad * 0.9, 0, Math.PI * 2)
      actx.fill()
    }
  }

  // Subtle fine mineral concrete/gravel grain (calm low-contrast tones — zero speckled noise!)
  for (let i = 0; i < 24000; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const s = 1 + rand() * 2.2
    const delta = Math.floor((rand() - 0.5) * 14)
    cctx.fillStyle = `rgb(${34 + delta},${40 + delta},${51 + delta})`
    cctx.fillRect(x, y, s, s)

    const bv = Math.max(92, Math.min(168, 128 + delta * 2))
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, s, s)
  }

  // Irregular asphalt/tar patch repairs breaking up repetition
  for (let i = 0; i < 8; i += 1) {
    const px = 40 + rand() * (size - 180)
    const py = 40 + rand() * (size - 140)
    const pw = 65 + rand() * 140
    const ph = 42 + rand() * 96
    cctx.fillStyle = 'rgba(16,19,27,0.58)'
    cctx.fillRect(px, py, pw, ph)
    cctx.strokeStyle = 'rgba(8,10,15,0.75)'
    cctx.lineWidth = 2.5
    cctx.strokeRect(px, py, pw, ph)
    rctx.fillStyle = 'rgb(156,156,156)'
    rctx.fillRect(px, py, pw, ph)
    bctx.fillStyle = 'rgb(116,116,116)'
    bctx.fillRect(px, py, pw, ph)
  }

  // Subtle weathered expansion joints (non-distracting architectural rhythm)
  for (let x = 256; x < size; x += 256) {
    cctx.strokeStyle = 'rgba(8,11,16,0.55)'
    cctx.lineWidth = 2.2
    cctx.beginPath(); cctx.moveTo(x, 0); cctx.lineTo(x, size); cctx.stroke()
    bctx.strokeStyle = 'rgb(64,64,64)'
    bctx.lineWidth = 3
    bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x, size); bctx.stroke()
    actx.strokeStyle = 'rgb(150,150,150)'
    actx.lineWidth = 5
    actx.beginPath(); actx.moveTo(x, 0); actx.lineTo(x, size); actx.stroke()
  }

  // Fine branching tar-sealed cracks
  for (let i = 0; i < 18; i += 1) {
    let cx = rand() * size
    let cy = rand() * size
    cctx.beginPath(); bctx.beginPath(); rctx.beginPath()
    cctx.moveTo(cx, cy); bctx.moveTo(cx, cy); rctx.moveTo(cx, cy)
    for (let s = 0; s < 7; s += 1) {
      cx += (rand() - 0.5) * 58
      cy += (rand() - 0.5) * 52
      cctx.lineTo(cx, cy); bctx.lineTo(cx, cy); rctx.lineTo(cx, cy)
    }
    cctx.strokeStyle = 'rgba(8,10,14,0.68)'; cctx.lineWidth = 2.0; cctx.stroke()
    bctx.strokeStyle = 'rgb(76,76,76)'; bctx.lineWidth = 2.4; bctx.stroke()
    rctx.strokeStyle = 'rgb(88,88,88)'; rctx.lineWidth = 2.6; rctx.stroke()
  }

  // Edge ambient occlusion along parapet boundary (top/sides)
  const topAo = actx.createLinearGradient(0, 0, 0, 145)
  topAo.addColorStop(0, 'rgb(112,112,112)')
  topAo.addColorStop(1, 'rgb(242,242,242)')
  actx.fillStyle = topAo
  actx.fillRect(0, 0, size, 145)

  // Calm, irregular rain puddles (~22% coverage): smooth roughness 0.04–0.07 inside puddles,
  // feathered damp rim (0.35), matte dry concrete elsewhere (0.86)
  const drawIrregularPuddle = (cx, cy, rx, ry, rot) => {
    const drawBlob = (ctx, fillStyle, scale = 1.0) => {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(rot)
      ctx.scale(scale, (ry / rx) * scale)
      ctx.beginPath()
      const pts = 24
      for (let i = 0; i <= pts; i += 1) {
        const ang = (i / pts) * Math.PI * 2
        const wobble = 1.0 + 0.16 * Math.sin(ang * 3 + cx * 0.02) + 0.11 * Math.cos(ang * 5 - cy * 0.03)
        const px = Math.cos(ang) * rx * wobble
        const py = Math.sin(ang) * rx * wobble
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fillStyle = fillStyle
      ctx.fill()
      ctx.restore()
    }

    // Damp feathered apron (0.11 roughness inside calm rainwater for silky natural reflections)
    const dampR = rctx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx * 1.25)
    dampR.addColorStop(0, 'rgb(28,28,28)')
    dampR.addColorStop(0.68, 'rgb(38,38,38)')
    dampR.addColorStop(0.86, 'rgb(112,112,112)')
    dampR.addColorStop(1, 'rgba(220,220,220,0)')
    drawBlob(rctx, dampR, 1.18)

    // Flatten surface bump strictly inside standing water
    const flatB = bctx.createRadialGradient(0, 0, rx * 0.18, 0, 0, rx * 1.1)
    flatB.addColorStop(0, 'rgb(128,128,128)')
    flatB.addColorStop(0.75, 'rgb(128,128,128)')
    flatB.addColorStop(1, 'rgba(128,128,128,0)')
    drawBlob(bctx, flatB, 1.0)

    // Slightly darken wet concrete beneath water
    const wetC = cctx.createRadialGradient(0, 0, rx * 0.18, 0, 0, rx * 1.22)
    wetC.addColorStop(0, 'rgba(10,14,22,0.58)')
    wetC.addColorStop(0.76, 'rgba(12,16,26,0.34)')
    wetC.addColorStop(1, 'rgba(12,16,26,0)')
    drawBlob(cctx, wetC, 1.14)
  }

  drawIrregularPuddle(548, 430, 145, 76, -0.14) // center-front catching orange horizon & city
  drawIrregularPuddle(735, 360, 118, 66, 0.22)  // near vending machine catching coral/cyan cans
  drawIrregularPuddle(318, 520, 112, 58, 0.12)  // near warm kiosk doorway
  drawIrregularPuddle(615, 255, 96, 48, -0.08)  // near parapet drainage grate

  const normalC = heightCanvasToNormalCanvas(bumpC, 1.65)
  return {
    map: finalizeTexture(colorC, { color: true, clamp: true }),
    bumpMap: finalizeTexture(bumpC, { clamp: true }),
    normalMap: finalizeTexture(normalC, { clamp: true }),
    roughnessMap: finalizeTexture(roughC, { clamp: true }),
    aoMap: finalizeTexture(aoC, { clamp: true }),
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

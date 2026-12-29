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

function finalizeTexture(canvas, { repeat = [1, 1], color = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat[0], repeat[1])
  if (color) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Rain-washed rooftop concrete slab: color map, bump map, and puddle roughness map.
 * Dark puddles stay glossy (low roughness) while damp concrete stays softly diffuse.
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

  // Base slate-indigo wet concrete
  cctx.fillStyle = '#25314a'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)
  rctx.fillStyle = 'rgb(178,178,178)'
  rctx.fillRect(0, 0, size, size)

  // Subtle aggregate tonal variation & damp patches
  for (let i = 0; i < 6500; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const w = 1 + rand() * 3.5
    const h = 1 + rand() * 3.5
    const delta = Math.floor((rand() - 0.5) * 26)
    cctx.fillStyle = `rgb(${37 + delta},${49 + delta},${74 + Math.floor(delta * 1.15)})`
    cctx.fillRect(x, y, w, h)

    const bv = 128 + delta * 2
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, w, h)

    const rv = 175 + Math.floor((rand() - 0.5) * 46)
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`
    rctx.fillRect(x, y, w, h)
  }

  // Soft grime clouds for lived-in Shinkai rooftop realism
  for (let i = 0; i < 24; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const rad = 28 + rand() * 68
    const dark = rand() > 0.45
    const cg = cctx.createRadialGradient(x, y, 4, x, y, rad)
    cg.addColorStop(0, dark ? 'rgba(18,24,40,0.28)' : 'rgba(58,72,102,0.16)')
    cg.addColorStop(1, 'rgba(0,0,0,0)')
    cctx.fillStyle = cg
    cctx.beginPath()
    cctx.arc(x, y, rad, 0, Math.PI * 2)
    cctx.fill()
  }

  // Architectural expansion joints & beveled slab seams
  const step = 64
  for (let p = 0; p <= size; p += step) {
    // Dark recessed joint
    cctx.strokeStyle = 'rgba(12,17,30,0.72)'
    cctx.lineWidth = 2.5
    cctx.beginPath(); cctx.moveTo(p, 0); cctx.lineTo(p, size); cctx.stroke()
    cctx.beginPath(); cctx.moveTo(0, p); cctx.lineTo(size, p); cctx.stroke()

    // Slight warm highlight lip beside joint
    cctx.strokeStyle = 'rgba(92,110,148,0.22)'
    cctx.lineWidth = 1
    cctx.beginPath(); cctx.moveTo(p + 2, 0); cctx.lineTo(p + 2, size); cctx.stroke()
    cctx.beginPath(); cctx.moveTo(0, p + 2); cctx.lineTo(size, p + 2); cctx.stroke()

    bctx.strokeStyle = 'rgb(42,42,42)'
    bctx.lineWidth = 3
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, size); bctx.stroke()
    bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(size, p); bctx.stroke()

    rctx.strokeStyle = 'rgb(225,225,225)'
    rctx.lineWidth = 3
    rctx.beginPath(); rctx.moveTo(p, 0); rctx.lineTo(p, size); rctx.stroke()
    rctx.beginPath(); rctx.moveTo(0, p); rctx.lineTo(size, p); rctx.stroke()
  }

  // Fine hairline concrete cracks
  cctx.strokeStyle = 'rgba(10,14,26,0.45)'
  cctx.lineWidth = 0.9
  for (let i = 0; i < 10; i += 1) {
    let cx = rand() * size
    let cy = rand() * size
    cctx.beginPath()
    cctx.moveTo(cx, cy)
    for (let s = 0; s < 6; s += 1) {
      cx += (rand() - 0.5) * 28
      cy += (rand() - 0.5) * 28
      cctx.lineTo(cx, cy)
    }
    cctx.stroke()
  }

  // Organic mirror puddles (darkened wet color, flat bump, ultra-low roughness)
  const puddles = [
    { x: 256, y: 250, rx: 148, ry: 72 },
    { x: 132, y: 318, rx: 94, ry: 54 },
    { x: 382, y: 292, rx: 98, ry: 50 },
    { x: 270, y: 386, rx: 124, ry: 46 },
    { x: 312, y: 150, rx: 92, ry: 40 },
    { x: 152, y: 170, rx: 74, ry: 34 },
  ]
  puddles.forEach(({ x, y, rx, ry }) => {
    const rg = rctx.createRadialGradient(x, y, rx * 0.14, x, y, rx)
    rg.addColorStop(0, 'rgb(10,10,10)')
    rg.addColorStop(0.68, 'rgb(28,28,28)')
    rg.addColorStop(1, 'rgba(178,178,178,0)')

    const bg = bctx.createRadialGradient(x, y, rx * 0.18, x, y, rx)
    bg.addColorStop(0, 'rgb(128,128,128)')
    bg.addColorStop(1, 'rgba(128,128,128,0)')

    const cg = cctx.createRadialGradient(x, y, rx * 0.12, x, y, rx)
    cg.addColorStop(0, 'rgba(14,22,40,0.48)')
    cg.addColorStop(0.75, 'rgba(18,27,48,0.28)')
    cg.addColorStop(1, 'rgba(18,27,48,0)')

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

  return {
    map: finalizeTexture(colorC, { color: true }),
    bumpMap: finalizeTexture(bumpC),
    roughnessMap: finalizeTexture(roughC),
  }
}

/**
 * Architectural precast concrete panel texture with vertical rain-streak weathering.
 */
export function createWallPanelMaps() {
  const size = 256
  const rand = makeRng(33921)
  const colorC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  colorC.width = bumpC.width = size
  colorC.height = bumpC.height = size
  const cctx = colorC.getContext('2d')
  const bctx = bumpC.getContext('2d')

  cctx.fillStyle = '#222f49'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)

  // Panel speckle
  for (let i = 0; i < 2400; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const d = Math.floor((rand() - 0.5) * 18)
    cctx.fillStyle = `rgb(${34 + d},${47 + d},${73 + d})`
    cctx.fillRect(x, y, 2, 2)
    bctx.fillStyle = `rgb(${128 + d * 2},${128 + d * 2},${128 + d * 2})`
    bctx.fillRect(x, y, 2, 2)
  }

  // Vertical rain weathering streaks from top coping
  for (let i = 0; i < 55; i += 1) {
    const x = rand() * size
    const len = 36 + rand() * 140
    const g = cctx.createLinearGradient(x, 0, x, len)
    g.addColorStop(0, `rgba(11,16,28,${0.18 + rand() * 0.25})`)
    g.addColorStop(1, 'rgba(11,16,28,0)')
    cctx.fillStyle = g
    cctx.fillRect(x, 0, 1 + rand() * 2.5, len)
  }

  // Precast seam grid + tie holes
  cctx.strokeStyle = 'rgba(12,18,32,0.7)'
  cctx.lineWidth = 2
  bctx.strokeStyle = 'rgb(52,52,52)'
  bctx.lineWidth = 2
  for (let x = 0; x <= size; x += 64) {
    cctx.beginPath(); cctx.moveTo(x, 0); cctx.lineTo(x, size); cctx.stroke()
    bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x, size); bctx.stroke()
  }
  for (let y = 0; y <= size; y += 64) {
    cctx.beginPath(); cctx.moveTo(0, y); cctx.lineTo(size, y); cctx.stroke()
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(size, y); bctx.stroke()
    for (let x = 16; x < size; x += 64) {
      cctx.fillStyle = 'rgba(8,12,24,0.65)'
      cctx.beginPath(); cctx.arc(x, y + 14, 1.8, 0, Math.PI * 2); cctx.fill()
      cctx.beginPath(); cctx.arc(x + 32, y + 14, 1.8, 0, Math.PI * 2); cctx.fill()
    }
  }

  return {
    map: finalizeTexture(colorC, { repeat: [2, 1], color: true }),
    bumpMap: finalizeTexture(bumpC, { repeat: [2, 1] }),
  }
}

/**
 * Brushed industrial slate metal for AC units, awning, water tank, and conduits.
 */
export function createBrushedMetalMaps() {
  const size = 256
  const rand = makeRng(88123)
  const colorC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  colorC.width = bumpC.width = size
  colorC.height = bumpC.height = size
  const cctx = colorC.getContext('2d')
  const bctx = bumpC.getContext('2d')

  cctx.fillStyle = '#2d3c59'
  cctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(128,128,128)'
  bctx.fillRect(0, 0, size, size)

  // Horizontal brushed grain
  for (let y = 0; y < size; y += 1) {
    const shift = Math.floor((rand() - 0.5) * 20)
    cctx.fillStyle = `rgb(${45 + shift},${60 + shift},${89 + Math.floor(shift * 1.1)})`
    cctx.fillRect(0, y, size, 1)
    bctx.fillStyle = `rgb(${128 + shift * 2},${128 + shift * 2},${128 + shift * 2})`
    bctx.fillRect(0, y, size, 1)
  }

  // Subtle riveted panel border
  cctx.strokeStyle = 'rgba(12,18,32,0.55)'
  cctx.lineWidth = 3
  cctx.strokeRect(4, 4, size - 8, size - 8)
  cctx.fillStyle = 'rgba(165,190,230,0.28)'
  for (let i = 16; i < size - 8; i += 44) {
    ;[
      [i, 12], [i, size - 12], [12, i], [size - 12, i],
    ].forEach(([rx, ry]) => {
      cctx.beginPath(); cctx.arc(rx, ry, 2.2, 0, Math.PI * 2); cctx.fill()
      bctx.fillStyle = 'rgb(210,210,210)'
      bctx.beginPath(); bctx.arc(rx, ry, 2.4, 0, Math.PI * 2); bctx.fill()
    })
  }

  return {
    map: finalizeTexture(colorC, { color: true }),
    bumpMap: finalizeTexture(bumpC),
  }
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

  // Brushed cabinet frame
  const bodyGrad = ctx.createLinearGradient(0, 0, w, h)
  bodyGrad.addColorStop(0, '#22314d')
  bodyGrad.addColorStop(0.5, '#19253c')
  bodyGrad.addColorStop(1, '#111a2c')
  ctx.fillStyle = bodyGrad
  ctx.fillRect(0, 0, w, h)

  // Glowing top marquee header
  const topGrad = ctx.createLinearGradient(16, 16, 240, 16)
  topGrad.addColorStop(0, '#ff7a59')
  topGrad.addColorStop(0.55, '#ffd180')
  topGrad.addColorStop(1, '#67d5ff')
  ctx.fillStyle = topGrad
  ctx.fillRect(16, 14, 224, 22)
  ctx.fillStyle = '#101829'
  ctx.font = '700 12px "JetBrains Mono", monospace'
  ctx.fillText('DUSK // DRINKS  24H', 48, 29)

  // Backlit drink bay
  const bayGrad = ctx.createLinearGradient(0, 44, 0, 248)
  bayGrad.addColorStop(0, '#e8f1ff')
  bayGrad.addColorStop(0.55, '#c7d9f2')
  bayGrad.addColorStop(1, '#9fb6d8')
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
    // Shelf metal rail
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
      // Label stripe & specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.fillRect(cx + 5, sy + 18, 14, 5)
      ctx.fillStyle = 'rgba(255,255,255,0.32)'
      ctx.fillRect(cx + 4, sy + 10, 3, 30)
      // Glowing button indicator under shelf
      ctx.fillStyle = r === 0 ? '#ff7a59' : r === 1 ? '#ffd180' : '#67d5ff'
      ctx.fillRect(cx + 5, sy + 51, 14, 4)
    }
  }

  // Diagonal glass reflection over display bay
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.beginPath()
  ctx.moveTo(40, 44); ctx.lineTo(108, 44); ctx.lineTo(52, 244); ctx.lineTo(16, 244)
  ctx.closePath(); ctx.fill()

  // Coin panel + LED price readout + dispenser slot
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

  // Pickup flap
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
  bg.addColorStop(0, 'rgba(15, 25, 46, 0.76)')
  bg.addColorStop(1, 'rgba(22, 34, 58, 0.48)')
  ctx.fillStyle = bg
  ctx.fillRect(10, 10, 492, 236)

  // Subtle horizontal glass micro-lines
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  for (let y = 14; y < 246; y += 6) {
    ctx.fillRect(10, y, 492, 1)
  }

  // Machined corner registration ticks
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

export function disposeMapSet(mapSet) {
  if (!mapSet) return
  Object.values(mapSet).forEach((t) => {
    if (t && typeof t.dispose === 'function') t.dispose()
  })
}

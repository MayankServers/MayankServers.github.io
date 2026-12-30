import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCw } from 'lucide-react'
import { buildActivityHeatmap } from '../data/github.js'

// High-DPI isometric 3D city block renderer (zero extra WebGL contexts).
// Taller lit towers represent more repositories updated on that day.
export default function GitHubSkyline3D({ repos }) {
  const canvasRef = useRef(null)
  const hitBoxesRef = useRef([])
  const [angle, setAngle] = useState(0.72)
  const [hovered, setHovered] = useState(null)
  const dragRef = useRef({ active: false, startX: 0, startAngle: 0.72 })

  const { weeks, days, max } = useMemo(() => buildActivityHeatmap(repos), [repos])

  const dayDate = (idx) => {
    const d = new Date()
    const daysAgo = weeks * 7 - 1 - idx
    d.setDate(d.getDate() - daysAgo)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = canvas.offsetWidth || 640
    const height = 270
    canvas.width = width * dpr
    canvas.height = height * dpr
    const ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, height)

    const cosA = Math.cos(angle)
    const sinA = Math.sin(angle)
    const cols = weeks
    const rows = 7
    const spacing = Math.min(width / (cols * 0.92 + 6), 14.5)
    const tile = spacing * 0.72
    const cx = width * 0.5
    const cy = height * 0.62

    const project = (gx, gy, gz) => {
      const rx = gx * cosA - gz * sinA
      const rz = gx * sinA + gz * cosA
      return {
        x: cx + rx * spacing * 0.95,
        y: cy + rz * spacing * 0.44 - gy,
        depth: rz,
      }
    }

    const bars = []
    for (let w = 0; w < cols; w += 1) {
      for (let d = 0; d < rows; d += 1) {
        const idx = w * 7 + d
        const val = days[idx] || 0
        const gx = w - cols / 2 + 0.5
        const gz = d - rows / 2 + 0.5
        const p = project(gx, 0, gz)
        bars.push({ idx, w, d, val, gx, gz, depth: p.depth })
      }
    }
    bars.sort((a, b) => a.depth - b.depth)

    // Subtle twilight ground slab
    const corners = [
      project(-cols / 2 - 0.5, 0, -rows / 2 - 0.5),
      project(cols / 2 + 0.5, 0, -rows / 2 - 0.5),
      project(cols / 2 + 0.5, 0, rows / 2 + 0.5),
      project(-cols / 2 - 0.5, 0, rows / 2 + 0.5),
    ]
    ctx.beginPath()
    ctx.moveTo(corners[0].x, corners[0].y)
    corners.slice(1).forEach((c) => ctx.lineTo(c.x, c.y))
    ctx.closePath()
    ctx.fillStyle = 'rgba(16, 26, 46, 0.7)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(103, 213, 255, 0.16)'
    ctx.lineWidth = 1
    ctx.stroke()

    const boxes = []
    bars.forEach((b) => {
      const ratio = max > 0 ? b.val / max : 0
      const h = b.val === 0 ? 3 : 10 + ratio * 74
      const hw = tile * 0.46

      const p0 = project(b.gx - hw / spacing, 0, b.gz - hw / spacing)
      const p1 = project(b.gx + hw / spacing, 0, b.gz - hw / spacing)
      const p2 = project(b.gx + hw / spacing, 0, b.gz + hw / spacing)
      const p3 = project(b.gx - hw / spacing, 0, b.gz + hw / spacing)

      const t0 = { x: p0.x, y: p0.y - h }
      const t1 = { x: p1.x, y: p1.y - h }
      const t2 = { x: p2.x, y: p2.y - h }
      const t3 = { x: p3.x, y: p3.y - h }

      let topCol = 'rgba(56, 74, 108, 0.65)'
      let leftCol = 'rgba(30, 42, 68, 0.75)'
      let rightCol = 'rgba(20, 30, 50, 0.85)'

      if (ratio > 0.66) {
        topCol = '#ff7a59'
        leftCol = '#c8533b'
        rightCol = '#8a3529'
      } else if (ratio > 0.33) {
        topCol = '#ffd180'
        leftCol = '#c79b52'
        rightCol = '#856634'
      } else if (b.val > 0) {
        topCol = '#67d5ff'
        leftCol = '#3b92b8'
        rightCol = '#255c78'
      }

      const isHover = hovered && hovered.idx === b.idx
      if (isHover) {
        topCol = '#ffffff'
      }

      // Draw visible side faces
      const drawFace = (pts, fill) => {
        ctx.beginPath()
        ctx.moveTo(pts[0].x, pts[0].y)
        pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y))
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
      }

      drawFace([p3, p2, t2, t3], leftCol)
      drawFace([p2, p1, t1, t2], rightCol)
      drawFace([t0, t1, t2, t3], topCol)

      if (b.val > 0) {
        const cxTop = (t0.x + t2.x) * 0.5
        const cyTop = (t0.y + t2.y) * 0.5
        boxes.push({ idx: b.idx, val: b.val, x: cxTop, y: cyTop, r: Math.max(8, tile * 0.8) })
      }
    })

    hitBoxesRef.current = boxes
  }, [angle, days, max, weeks, hovered])

  const handleMove = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX
      setAngle(dragRef.current.startAngle + dx * 0.008)
      return
    }

    let best = null
    let bestD = Infinity
    for (const box of hitBoxesRef.current) {
      const d = Math.hypot(x - box.x, y - box.y)
      if (d < box.r && d < bestD) {
        best = box
        bestD = d
      }
    }
    setHovered(best)
  }

  return (
    <div className="dusk-panel rounded-2xl p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#d7e5f8]/85">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#ff7a59] shadow-[0_0_8px_#ff7a59]" />
          <span className="font-display font-medium text-white">3D Activity Skyline</span>
          <span className="font-mono text-[10px] text-[#67d5ff]/75 uppercase">Drag to orbit</span>
        </div>
        <button
          type="button"
          onClick={() => setAngle((a) => a + 0.55)}
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-[#d7e5f8]/75 transition-colors hover:border-[#67d5ff]/45 hover:text-white"
        >
          <RotateCw size={11} /> Rotate
        </button>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          onMouseDown={(e) => {
            dragRef.current = { active: true, startX: e.clientX, startAngle: angle }
          }}
          onMouseUp={() => { dragRef.current.active = false }}
          onMouseLeave={() => {
            dragRef.current.active = false
            setHovered(null)
          }}
          onMouseMove={handleMove}
          className="h-[270px] w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D isometric GitHub repository update skyline"
        />
        {hovered && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-white/15 bg-[#0e1626]/95 px-2.5 py-1.5 font-mono text-[10px] text-white shadow-lg"
            style={{ left: hovered.x, top: Math.max(24, hovered.y - 8) }}
          >
            <span className="text-[#ffd180]">{dayDate(hovered.idx)}</span> · {hovered.val} repo update{hovered.val > 1 ? 's' : ''}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#d7e5f8]/55">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px] bg-[#67d5ff]" /> Low</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px] bg-[#ffd180]" /> Active</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px] bg-[#ff7a59]" /> Peak</span>
        <span className="ml-auto">Built from public GitHub API push dates</span>
      </div>
    </div>
  )
}

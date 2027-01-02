import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, X } from 'lucide-react'
import { ambientAudio } from '../utils/ambientAudio.js'

export default function SystemDiagnostics({
  open = false,
  onToggle,
  telemetryRef,
  weather = 'dusk',
  cameraMode = 'SCROLL',
  postfxPreset = 'default',
  neonPreset = 'default',
  trainSpeed = 1,
  trainPaused = false,
  unlockedCount = 0,
  hideTrigger = false,
}) {
  const [stats, setStats] = useState({
    fps: 60,
    calls: 0,
    tris: 0,
    geoms: 0,
    textures: 0,
    heapMB: null,
    droneAlt: '3.6',
  })

  // Poll live WebGL diagnostics gently every 450ms only while monitor is open (zero per-frame re-renders)
  useEffect(() => {
    if (!open) return undefined
    const sample = () => {
      const fx = telemetryRef?.current
      const heap =
        typeof performance !== 'undefined' && performance.memory
          ? Math.round((performance.memory.usedJSHeapSize / 1048576) * 10) / 10
          : null
      setStats({
        fps: Math.round(fx?.fps ?? 60),
        calls: fx?.drawCalls ?? 0,
        tris: fx?.triangles ?? 0,
        geoms: fx?.geometries ?? 0,
        textures: fx?.textures ?? 0,
        heapMB: heap,
        droneAlt: (fx?.droneAlt ?? 3.6).toFixed(1),
      })
    }
    sample()
    const id = setInterval(sample, 450)
    return () => clearInterval(id)
  }, [open, telemetryRef])

  return (
    <div className="pointer-events-none fixed bottom-14 left-4 z-30 flex flex-col-reverse items-start gap-2 sm:bottom-5 sm:left-5">
      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto w-[352px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#00e5ff]/35 bg-[#060f1e]/88 p-3 font-mono text-[10px] text-[#d7e5f8]/88 shadow-[0_14px_38px_rgba(0,0,0,0.62)] backdrop-blur-xl"
            aria-label="System diagnostics monitor"
          >
            <div className="flex items-center justify-between border-b border-[#00e5ff]/20 pb-1.5">
              <span className="flex items-center gap-1.5 tracking-[0.16em] text-[#00e5ff] uppercase">
                <Activity size={12} />
                SYS // DIAG
              </span>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playUiClick(480)
                  onToggle?.()
                }}
                aria-label="Close diagnostics"
                className="rounded p-0.5 text-[#d7e5f8]/60 hover:bg-white/10 hover:text-white"
              >
                <X size={12} />
              </button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">FPS</span>
                <span className={`font-semibold ${stats.fps >= 45 ? 'text-[#38f2a8]' : stats.fps >= 25 ? 'text-[#ffd180]' : 'text-[#ff7a59]'}`}>
                  {stats.fps}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">CAMERA</span>
                <span className="text-[#ffd180] uppercase">{cameraMode}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">DRAW CALLS</span>
                <span className="text-white">{stats.calls}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">WEATHER</span>
                <span className="text-[#7ceeff] uppercase">{weather}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">TRIANGLES</span>
                <span className="text-white">{stats.tris.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">TRAIN</span>
                <span className="text-white">{trainPaused ? 'PAUSED' : `${trainSpeed}x`}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">GEOM / TEX</span>
                <span className="text-white">
                  {stats.geoms} / {stats.textures}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">NEON</span>
                <span className="text-white uppercase">{neonPreset}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">JS HEAP</span>
                <span className="text-[#7ceeff]">{stats.heapMB !== null ? `${stats.heapMB} MB` : 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">POSTFX</span>
                <span className="text-[#ff73e2] uppercase">{postfxPreset}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">DRONE ALT</span>
                <span className="text-white">{stats.droneAlt}m</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#d7e5f8]/55">SECRETS</span>
                <span className="text-[#38f2a8]">{unlockedCount} unlocked</span>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {!open && !hideTrigger && (
        <button
          type="button"
          onClick={() => {
            ambientAudio.playUiClick(620)
            onToggle?.()
          }}
          className="pointer-events-auto hidden items-center gap-1.5 rounded-full border border-[#00e5ff]/25 bg-[#06101e]/72 px-2.5 py-1 font-mono text-[9.5px] tracking-[0.14em] text-[#7ceeff]/85 uppercase backdrop-blur-md transition-colors hover:border-[#00e5ff]/60 hover:text-white md:inline-flex"
          aria-label="Open system diagnostics"
          title="Live WebGL System Diagnostics"
        >
          <Activity size={11} />
          DIAG
        </button>
      )}
    </div>
  )
}

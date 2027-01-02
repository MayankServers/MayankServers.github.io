import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, Radar, Terminal, X } from 'lucide-react'
import { ambientAudio } from '../utils/ambientAudio.js'

export default function DroneHudOverlay({
  dronePov = false,
  onExitDronePov,
  telemetryRef,
  activeDiscovery = null,
  onCloseDiscovery,
  onRunDiscoveryCommand,
}) {
  const [telemetry, setTelemetry] = useState({ alt: '3.6', speed: '0.0' })

  // Poll live telemetry gently every 120ms only while Drone POV is active (zero per-frame re-renders)
  useEffect(() => {
    if (!dronePov) return undefined
    const id = setInterval(() => {
      const t = telemetryRef?.current
      if (!t) return
      setTelemetry({
        alt: (t.droneAlt ?? 3.6).toFixed(1),
        speed: (t.droneSpeed ?? 0).toFixed(1),
      })
    }, 120)
    return () => clearInterval(id)
  }, [dronePov, telemetryRef])

  return (
    <>
      {/* Minimal Cyan Drone POV Reticle & Telemetry */}
      <AnimatePresence>
        {dronePov && (
          <motion.div
            key="drone-pov-hud"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none fixed inset-0 z-30"
            aria-label="Drone POV telemetry HUD"
          >
            {/* Subtle corner viewfinder brackets */}
            <div className="absolute left-5 top-20 h-7 w-7 border-l-2 border-t-2 border-[#00e5ff]/60 sm:left-8" />
            <div className="absolute right-5 top-20 h-7 w-7 border-r-2 border-t-2 border-[#00e5ff]/60 sm:right-8" />
            <div className="absolute bottom-20 left-5 h-7 w-7 border-b-2 border-l-2 border-[#00e5ff]/60 sm:left-8" />
            <div className="absolute bottom-20 right-5 h-7 w-7 border-b-2 border-r-2 border-[#00e5ff]/60 sm:right-8" />

            {/* Minimal centered cyan reticle */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[#00e5ff]/75">
              <Crosshair size={34} strokeWidth={1.25} className="drop-shadow-[0_0_10px_rgba(0,229,255,0.65)]" />
            </div>

            {/* Bottom telemetry readout strip */}
            <div className="pointer-events-auto absolute bottom-5 left-1/2 flex w-[min(94vw,600px)] -translate-x-1/2 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#00e5ff]/35 bg-[#06101f]/82 px-4 py-2.5 font-mono text-[10px] tracking-[0.14em] uppercase shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl">
              <div className="flex items-center gap-2 text-[#7ceeff]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#00e5ff] shadow-[0_0_8px_#00e5ff]" />
                <span>DRONE ONLINE</span>
              </div>
              <div className="flex items-center gap-4 text-[#d7e5f8]/85">
                <span>
                  ALT <strong className="text-white">{telemetry.alt}m</strong>
                </span>
                <span>
                  SPD <strong className="text-white">{telemetry.speed}m/s</strong>
                </span>
                <span className="hidden text-[#ffd180] sm:inline">MODE: DRONE POV</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playDroneToggle(false)
                  onExitDronePov?.()
                }}
                className="rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/15 px-2.5 py-1 text-[10px] text-[#b9f6ff] transition-colors hover:bg-[#00e5ff]/30 hover:text-white"
              >
                Exit [C]
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rooftop Discovery Tooltip / Unlock Card */}
      <AnimatePresence>
        {activeDiscovery && (
          <motion.aside
            key={activeDiscovery.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24 }}
            className="pointer-events-auto fixed bottom-20 left-1/2 z-40 w-[min(92vw,390px)] -translate-x-1/2 rounded-2xl border bg-[#07101f]/92 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.72)] backdrop-blur-xl sm:bottom-24"
            style={{ borderColor: `${activeDiscovery.accent}66` }}
            aria-label="Rooftop discovery card"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-lg border"
                  style={{ borderColor: `${activeDiscovery.accent}55`, background: `${activeDiscovery.accent}1a`, color: activeDiscovery.accent }}
                >
                  <Radar size={14} />
                </span>
                <div>
                  <p className="font-mono text-[9px] tracking-[0.18em] uppercase" style={{ color: activeDiscovery.accent }}>
                    Discovery · {activeDiscovery.label}
                  </p>
                  <h3 className="font-display text-sm font-semibold text-white">{activeDiscovery.title}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseDiscovery}
                aria-label="Close discovery tooltip"
                className="rounded-lg p-1 text-[#d7e5f8]/65 hover:bg-white/10 hover:text-white"
              >
                <X size={14} />
              </button>
            </div>
            <p className="mt-2 font-mono text-xs text-[#d7e5f8]/88">{activeDiscovery.detail}</p>
            {activeDiscovery.command && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <span className="font-mono text-[10px] text-[#d7e5f8]/60">
                  Unlocked cmd: <code className="text-[#ffd180]">{activeDiscovery.command}</code>
                </span>
                <button
                  type="button"
                  onClick={() => onRunDiscoveryCommand?.(activeDiscovery.command)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/15 px-2.5 py-1 font-mono text-[10px] text-[#9eeeff] transition-colors hover:bg-[#00e5ff]/28 hover:text-white"
                >
                  <Terminal size={11} />
                  Run in Terminal
                </button>
              </div>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}

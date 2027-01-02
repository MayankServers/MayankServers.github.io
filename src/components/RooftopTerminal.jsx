import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Terminal, X } from 'lucide-react'
import { profile, projects, skills } from '../data/content.js'
import { anime } from '../data/anime.js'
import { ambientAudio } from '../utils/ambientAudio.js'
import { getIstClockSnapshot } from '../utils/istTime.js'
import { ROOFTOP_DISCOVERIES } from './shinkai/RooftopDiscoveries.jsx'

const SECTIONS = ['home', 'about', 'journey', 'projects', 'skills', 'github', 'anime', 'contact']

const COMMAND_CATALOG = [
  { cmd: 'help', desc: 'List all OS commands' },
  { cmd: 'clear', desc: 'Clear output buffer' },
  { cmd: 'about', desc: 'About this Neo Delhi rooftop portfolio' },
  { cmd: 'status', desc: 'Live system & world state summary' },
  { cmd: 'whoami', desc: 'Developer profile & stack' },
  { cmd: 'time', desc: 'Live India Standard Time (DEL // IST)' },
  { cmd: 'date', desc: 'Current IST date' },
  { cmd: 'version', desc: 'OS & build version' },
  { cmd: 'camera hero', desc: 'Return camera to hero framing' },
  { cmd: 'camera drone', desc: 'Enter companion drone POV' },
  { cmd: 'camera devlab', desc: 'Zoom into DEV.LAB billboard' },
  { cmd: 'camera anime', desc: 'Zoom into ANIME 129+ billboard' },
  { cmd: 'camera free', desc: 'Unlock scroll-anchored free camera' },
  { cmd: 'camera reset', desc: 'Reset camera & active overlays' },
  { cmd: 'camera tour', desc: 'Start 15s cinematic rooftop tour' },
  { cmd: 'train status', desc: 'Show 8-car express metro status' },
  { cmd: 'train speed 1', desc: 'Set metro speed to 1x' },
  { cmd: 'train speed 2', desc: 'Set metro speed to 2x' },
  { cmd: 'train speed 3', desc: 'Set metro speed to 3x' },
  { cmd: 'train pause', desc: 'Pause the elevated metro train' },
  { cmd: 'train resume', desc: 'Resume the elevated metro train' },
  { cmd: 'neon cyan', desc: 'Set rooftop neon rails to electric cyan' },
  { cmd: 'neon magenta', desc: 'Set rooftop neon rails to hot magenta' },
  { cmd: 'neon violet', desc: 'Set rooftop neon rails to deep violet' },
  { cmd: 'neon amber', desc: 'Set rooftop neon rails to warm amber' },
  { cmd: 'neon reset', desc: 'Restore default dual-tone neon palette' },
  { cmd: 'weather dusk', desc: 'Dusk violet-amber preset' },
  { cmd: 'weather drizzle', desc: 'Night drizzle preset' },
  { cmd: 'weather storm', desc: 'Storm lightning preset' },
  { cmd: 'weather auto', desc: 'Sync lighting to live IST time' },
  { cmd: 'drone follow', desc: 'Activate drone follow POV' },
  { cmd: 'drone stop', desc: 'Exit drone POV mode' },
  { cmd: 'drone status', desc: 'Show live drone altitude & speed' },
  { cmd: 'matrix', desc: 'Apply Matrix emerald phosphor grade' },
  { cmd: 'blade-runner', desc: 'Apply Blade Runner cyan-amber grade' },
  { cmd: 'cinematic', desc: 'Apply deep filmic teal-gold grade' },
  { cmd: 'glitch', desc: 'Trigger controlled chromatic glitch burst' },
  { cmd: 'postfx reset', desc: 'Reset post-processing color grade' },
  { cmd: 'world scan', desc: 'Scan hidden rooftop discovery beacons' },
  { cmd: 'world coordinates', desc: 'Display configured rooftop coordinates' },
  { cmd: 'world discoveries', desc: 'List unlocked secrets & commands' },
  { cmd: 'world reset', desc: 'Reset train, neon, postfx & weather to defaults' },
  { cmd: 'projects', desc: 'List real active & archived projects' },
  { cmd: 'skills', desc: 'List core technologies' },
  { cmd: 'anime', desc: `Search ${anime.length} watched titles` },
  { cmd: 'random', desc: 'Pick a random anime series' },
  { cmd: 'quality', desc: 'Set graphics quality: low | balanced | ultra' },
  { cmd: 'sound', desc: 'Toggle ambient audio: on | off' },
  { cmd: 'goto', desc: 'Jump to section (home..contact)' },
  { cmd: 'github', desc: 'Print GitHub URL' },
  { cmd: 'contact', desc: 'Print email, Discord & GitHub' },
  { cmd: 'matcha', desc: 'Secret: emerald puddle drink effect' },
  { cmd: 'sunset', desc: 'Secret: coral brew amber shift' },
  { cmd: 'thunder', desc: 'Secret: storm soda lightning surge' },
  { cmd: 'egg', desc: 'Secret drainage stencil message' },
  { cmd: 'coords', desc: 'Secret DEV.LAB geolocation' },
  { cmd: 'exit', desc: 'Close terminal' },
]

function jumpTo(sectionId) {
  const el = document.getElementById(sectionId)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function RooftopTerminal({
  open,
  onClose,
  weather,
  onSetWeather,
  quality = 'balanced',
  onSetQuality,
  soundOn,
  onToggleSound,
  dronePov = false,
  onToggleDronePov,
  onSetDronePov,
  onDrinkEffect,
  unlockedCommands = [],
  pendingCommand = null,
  onClearPendingCommand,
  // Phase 3 shared world-control hooks
  worldControl,
  telemetryRef,
}) {
  const [history, setHistory] = useState([
    { type: 'sys', text: 'NEO DELHI ROOFTOP OS // v4.0 — INTERACTIVE CONTROL SHELL' },
    { type: 'sys', text: 'Type "help" for commands · Tab autocomplete · ↑/↓ history · Esc exit.' },
  ])
  const [input, setInput] = useState('')
  const [cmdHistory, setCmdHistory] = useState([])
  const [histIdx, setHistIdx] = useState(-1)
  const inputRef = useRef(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [open])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [history])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase()
    if (!q) return []
    return COMMAND_CATALOG.filter((c) => c.cmd.startsWith(q) && c.cmd !== q).slice(0, 5)
  }, [input])

  const push = (...lines) => setHistory((prev) => [...prev, ...lines])

  const runCommand = async (raw) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    ambientAudio.playUiClick(720)
    setCmdHistory((prev) => [...prev.slice(-39), trimmed])
    setHistIdx(-1)

    const lowerFull = trimmed.toLowerCase()
    const [cmd, ...rest] = trimmed.split(/\s+/)
    const arg = rest.join(' ')
    const lower = cmd.toLowerCase()
    const argLower = arg.toLowerCase()
    const snap = getIstClockSnapshot()
    const fx = telemetryRef?.current

    push({ type: 'cmd', text: `mayank@neo-delhi:~$ ${trimmed}` })

    if (lower === 'help') {
      push(
        { type: 'sys', text: 'GENERAL:   help | clear | about | status | whoami | time | date | version' },
        { type: 'sys', text: 'CAMERA:    camera hero | drone | devlab | anime | free | reset | tour' },
        { type: 'sys', text: 'TRAIN:     train status | speed 1|2|3 | pause | resume' },
        { type: 'sys', text: 'LIGHTING:  neon cyan | magenta | violet | amber | reset' },
        { type: 'sys', text: 'WEATHER:   weather dusk | drizzle | storm | auto' },
        { type: 'sys', text: 'DRONE:     drone follow | stop | status' },
        { type: 'sys', text: 'POSTFX:    matrix | blade-runner | cinematic | glitch | postfx reset' },
        { type: 'sys', text: 'WORLD:     world scan | coordinates | discoveries | reset' },
        { type: 'out', text: 'PORTFOLIO: projects | skills | anime <q> | random | goto <sec> | github | contact' },
        { type: 'out', text: 'SYSTEM:    quality low|balanced|ultra | sound on|off | clear | exit' }
      )
    } else if (lower === 'about') {
      push(
        { type: 'accent', text: 'Neo Delhi 2099 — Interactive 3D Rooftop Portfolio' },
        { type: 'out', text: 'Built with React 18, Three.js, React Three Fiber, Lenis, GSAP & Tailwind CSS.' }
      )
    } else if (lower === 'whoami') {
      push(
        { type: 'accent', text: `${profile.name} — ${profile.role}` },
        { type: 'out', text: profile.intro },
        { type: 'out', text: `Anime watched: ${anime.length} · Email: ${profile.email}` }
      )
    } else if (lower === 'time') {
      push({ type: 'accent', text: `DEL // IST  ${snap.timeStr}` })
    } else if (lower === 'date') {
      push({ type: 'accent', text: `${snap.dateStr} (Asia/Kolkata)` })
    } else if (lower === 'version') {
      push({ type: 'accent', text: 'NEO DELHI ROOFTOP OS v4.0.0 — Phases 1–4 Integrated' })
    } else if (lower === 'status') {
      push(
        { type: 'accent', text: '[SYSTEM STATUS]' },
        { type: 'out', text: `  Weather: ${weather.toUpperCase()}  |  Quality: ${quality.toUpperCase()}  |  Audio: ${soundOn ? 'ON' : 'OFF'}` },
        { type: 'out', text: `  Train:   ${worldControl?.trainPaused ? 'PAUSED' : `${worldControl?.trainSpeed ?? 1}x`}  |  Neon: ${(worldControl?.neonPreset || 'default').toUpperCase()}  |  PostFX: ${(worldControl?.postfxPreset || 'default').toUpperCase()}` },
        { type: 'out', text: `  Drone:   ${dronePov ? 'POV ACTIVE' : 'STANDBY'}  |  FPS: ${Math.round(fx?.fps ?? 60)}  |  Secrets: ${unlockedCommands.length}` }
      )
    } else if (lower === 'camera') {
      if (argLower === 'hero' || argLower === 'free' || argLower === 'reset') {
        worldControl?.setCameraMode('free')
        onClose()
        jumpTo('home')
      } else if (argLower === 'drone') {
        onClose()
        worldControl?.setCameraMode('drone')
      } else if (argLower === 'devlab') {
        onClose()
        worldControl?.setCameraMode('devlab')
      } else if (argLower === 'anime') {
        onClose()
        worldControl?.setCameraMode('anime')
      } else if (argLower === 'tour') {
        onClose()
        worldControl?.setCameraMode('tour')
      } else {
        push({ type: 'warn', text: 'Usage: camera hero | drone | devlab | anime | free | reset | tour' })
      }
    } else if (lower === 'train') {
      if (argLower === 'status') {
        push({
          type: 'accent',
          text: `8-Car Metro: ${worldControl?.trainPaused ? 'PAUSED' : `RUNNING (${worldControl?.trainSpeed ?? 1}x)`} · Lead X: ${(fx?.trainLeadX ?? 0).toFixed(1)}m`,
        })
      } else if (argLower === 'pause') {
        worldControl?.setTrainPaused(true)
        push({ type: 'accent', text: 'Metro train paused on viaduct.' })
      } else if (argLower === 'resume') {
        worldControl?.setTrainPaused(false)
        push({ type: 'accent', text: 'Metro train resumed.' })
      } else if (['speed 1', 'speed 2', 'speed 3'].includes(argLower)) {
        const sp = Number(argLower.split(' ')[1])
        worldControl?.setTrainPaused(false)
        worldControl?.setTrainSpeed(sp)
        push({ type: 'accent', text: `Metro speed set to ${sp}x.` })
      } else {
        push({ type: 'warn', text: 'Usage: train status | speed 1 | speed 2 | speed 3 | pause | resume' })
      }
    } else if (lower === 'neon') {
      if (['cyan', 'magenta', 'violet', 'amber', 'reset'].includes(argLower)) {
        const next = argLower === 'reset' ? 'default' : argLower
        worldControl?.setNeonPreset(next)
        push({ type: 'accent', text: `Rooftop neon accent set to: ${next.toUpperCase()}` })
      } else {
        push({ type: 'warn', text: 'Usage: neon cyan | magenta | violet | amber | reset' })
      }
    } else if (lower === 'drone') {
      if (argLower === 'follow') {
        onClose()
        onSetDronePov ? onSetDronePov(true) : onToggleDronePov?.()
      } else if (argLower === 'stop') {
        onSetDronePov ? onSetDronePov(false) : (dronePov && onToggleDronePov?.())
        push({ type: 'accent', text: 'Drone POV disengaged.' })
      } else if (argLower === 'status') {
        push({
          type: 'accent',
          text: `Scout Drone: ${dronePov ? 'POV ACTIVE' : 'AUTOPILOT'} · Alt ${(fx?.droneAlt ?? 3.6).toFixed(1)}m · Spd ${(fx?.droneSpeed ?? 0).toFixed(1)}m/s`,
        })
      } else {
        onClose()
        onToggleDronePov?.()
      }
    } else if (lowerFull === 'matrix') {
      worldControl?.setPostfxPreset('matrix')
      push({ type: 'accent', text: 'PostFX grade: MATRIX (emerald phosphor).' })
    } else if (lowerFull === 'blade-runner') {
      worldControl?.setPostfxPreset('blade-runner')
      push({ type: 'accent', text: 'PostFX grade: BLADE RUNNER (cyan-amber contrast).' })
    } else if (lowerFull === 'cinematic') {
      worldControl?.setPostfxPreset('cinematic')
      push({ type: 'accent', text: 'PostFX grade: CINEMATIC (teal-gold filmic).' })
    } else if (lowerFull === 'glitch') {
      worldControl?.triggerGlitch()
      push({ type: 'accent', text: 'Controlled chromatic glitch pulse dispatched.' })
    } else if (lower === 'postfx' && argLower === 'reset') {
      worldControl?.setPostfxPreset('default')
      push({ type: 'accent', text: 'Post-processing grade restored to default dusk split-tone.' })
    } else if (lower === 'world') {
      if (argLower === 'scan') {
        push({ type: 'sys', text: `SCANNING ${ROOFTOP_DISCOVERIES.length} ROOFTOP BEACONS...` })
        ROOFTOP_DISCOVERIES.forEach((d) => {
          const found = unlockedCommands.includes(d.command)
          push({
            type: found ? 'accent' : 'out',
            text: `  [${found ? 'UNLOCKED' : 'HIDDEN  '}] ${d.title} — (${d.pos[0].toFixed(1)}, ${d.pos[2].toFixed(1)}) · cmd: ${d.command}`,
          })
        })
      } else if (argLower === 'coordinates') {
        push(
          { type: 'accent', text: '[CONFIGURED ROOFTOP COORDINATES]' },
          { type: 'out', text: '  Hero Cam:      (0.4, 2.4, 6.2)' },
          { type: 'out', text: '  DEV.LAB Sign:  (1.6, 3.1, -9.9)' },
          { type: 'out', text: '  ANIME 129+:    (5.6, 2.9, -9.3)' },
          { type: 'out', text: '  Vending Unit:  (7.4, 0.0, -6.2)' },
          { type: 'out', text: '  Metro Viaduct: (x, 2.2, -27.0)' }
        )
      } else if (argLower === 'discoveries') {
        push({
          type: unlockedCommands.length ? 'accent' : 'out',
          text: unlockedCommands.length
            ? `Unlocked commands (${unlockedCommands.length}): ${unlockedCommands.join(', ')}`
            : 'No secrets unlocked yet. Dispense special drinks [E] or sweep the Drone Spotlight [C].',
        })
      } else if (argLower === 'reset') {
        worldControl?.resetWorld()
        push({ type: 'accent', text: 'All world overrides reset (train 1x, dusk, default neon & postfx).' })
      } else {
        push({ type: 'warn', text: 'Usage: world scan | coordinates | discoveries | reset' })
      }
    } else if (lower === 'projects') {
      projects.forEach((p) => {
        push({
          type: p.status === 'Active' ? 'accent' : 'out',
          text: `[${p.status.toUpperCase()}] ${p.title} — ${p.tech.join(', ')}`,
        })
      })
    } else if (lower === 'skills') {
      push({ type: 'out', text: skills.map((s) => `${s.name} (${s.desc})`).join('\n') })
    } else if (lower === 'anime') {
      if (!arg) {
        push({ type: 'warn', text: `Usage: anime <search term> (catalog has ${anime.length} titles)` })
      } else {
        const matches = anime.filter((a) => a.title.toLowerCase().includes(argLower)).slice(0, 8)
        if (!matches.length) push({ type: 'warn', text: `No titles matched "${arg}".` })
        else matches.forEach((m) => push({ type: 'accent', text: `• ${m.title} [${m.genres.join(', ')}]` }))
      }
    } else if (lower === 'random') {
      const pick = anime[Math.floor(Math.random() * anime.length)]
      push({ type: 'accent', text: `Tonight's pick: ${pick.title} (${pick.genres.join(', ')})` })
    } else if (lower === 'weather') {
      if (['dusk', 'drizzle', 'storm', 'auto'].includes(argLower)) {
        onSetWeather(argLower)
        push({
          type: 'accent',
          text: argLower === 'auto' ? 'Synced to AUTO (India Standard Time).' : `Weather preset set to: ${argLower.toUpperCase()}`,
        })
      } else {
        push({ type: 'warn', text: `Current: ${weather}. Choose: dusk | drizzle | storm | auto` })
      }
    } else if (lower === 'discoveries') {
      push({
        type: unlockedCommands.length ? 'accent' : 'out',
        text: unlockedCommands.length
          ? `Unlocked commands (${unlockedCommands.length}): ${unlockedCommands.join(', ')}`
          : 'No secrets unlocked yet. Dispense special drinks [E] or sweep the Drone Spotlight [C].',
      })
    } else if (lower === 'matcha') {
      onDrinkEffect?.('matcha')
      push({ type: 'accent', text: '[DEV MATCHA // MINT PROTOCOL] Emerald puddles active.' })
    } else if (lower === 'sunset') {
      onDrinkEffect?.('coral')
      push({ type: 'accent', text: '[CORAL BREW // AMBER OVERDRIVE] Sunset amber glow active.' })
    } else if (lower === 'thunder') {
      onDrinkEffect?.('storm')
      push({ type: 'accent', text: '[STORM SODA // SURGE DISCHARGE] Lightning flash triggered.' })
    } else if (lower === 'egg') {
      push({ type: 'accent', text: '[NEO DELHI 2099 // DRAINAGE STENCIL] Easter egg found! Try matrix, blade-runner, glitch, or world scan.' })
    } else if (lower === 'coords') {
      push({ type: 'accent', text: '[WAYPOINT // DEV.LAB] 28.6139° N, 77.2090° E — https://mayank.is-a.dev' })
    } else if (lower === 'quality') {
      const normalized = argLower === 'high' ? 'ultra' : argLower === 'medium' ? 'balanced' : argLower
      if (['low', 'balanced', 'ultra'].includes(normalized)) {
        onSetQuality?.(normalized)
        push({ type: 'accent', text: `Graphics tier set to: ${normalized.toUpperCase()}` })
      } else {
        push({ type: 'warn', text: `Current: ${quality}. Choose: low | balanced | ultra` })
      }
    } else if (lower === 'sound') {
      if (argLower === 'on' && !soundOn) await onToggleSound(true)
      else if (argLower === 'off' && soundOn) await onToggleSound(false)
      else if (!argLower) await onToggleSound(!soundOn)
      push({ type: 'accent', text: `Ambient audio: ${argLower === 'off' ? 'OFF' : argLower === 'on' ? 'ON' : !soundOn ? 'ON' : 'OFF'}` })
    } else if (lower === 'goto') {
      if (SECTIONS.includes(argLower)) {
        onClose()
        jumpTo(argLower)
      } else {
        push({ type: 'warn', text: `Unknown section. Try: ${SECTIONS.join(', ')}` })
      }
    } else if (lower === 'github') {
      push({ type: 'accent', text: profile.github })
    } else if (lower === 'contact') {
      push(
        { type: 'accent', text: `Email:   ${profile.email}` },
        { type: 'accent', text: `Discord: ${profile.discordHandle}` },
        { type: 'accent', text: `GitHub:  ${profile.github}` }
      )
    } else if (lower === 'clear') {
      setHistory([{ type: 'sys', text: 'Buffer cleared.' }])
    } else if (lower === 'exit' || lower === 'quit') {
      onClose()
    } else {
      push({ type: 'warn', text: `Invalid command: "${cmd}". Type "help" or press Tab to autocomplete.` })
    }
  }

  useEffect(() => {
    if (open && pendingCommand) {
      runCommand(pendingCommand)
      onClearPendingCommand?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingCommand])

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      if (suggestions.length > 0) {
        setInput(suggestions[0].cmd)
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!cmdHistory.length) return
      const nextIdx = histIdx === -1 ? cmdHistory.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(nextIdx)
      setInput(cmdHistory[nextIdx])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (histIdx === -1) return
      const nextIdx = histIdx + 1
      if (nextIdx >= cmdHistory.length) {
        setHistIdx(-1)
        setInput('')
      } else {
        setHistIdx(nextIdx)
        setInput(cmdHistory[nextIdx])
      }
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          data-lenis-prevent
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#060b16]/76 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Rooftop interactive terminal"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            data-lenis-prevent
            className="dusk-panel hud-corners relative flex h-[min(80vh,540px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#00e5ff]/35 shadow-[0_32px_90px_rgba(0,0,0,0.72),0_0_32px_rgba(0,229,255,0.12)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#00e5ff]/20 bg-[#081224]/92 px-4 py-3">
              <div className="flex items-center gap-2.5 font-mono text-xs text-[#7ceeff]">
                <Terminal size={14} className="text-[#00e5ff]" />
                <span>mayank@neo-delhi-os:~</span>
                <span className="rounded border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2 py-0.5 text-[10px] text-[#7ceeff] uppercase">
                  {weather}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close terminal"
                className="rounded-lg p-1 text-[#d7e5f8]/65 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Output buffer */}
            <div
              ref={scrollRef}
              data-lenis-prevent
              className="crt-surface flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-4 py-4 font-mono text-xs leading-relaxed"
            >
              {history.map((line, i) => (
                <pre
                  key={i}
                  className={`whitespace-pre-wrap break-words font-mono ${
                    line.type === 'cmd'
                      ? 'text-white'
                      : line.type === 'sys'
                        ? 'text-[#00e5ff]/90'
                        : line.type === 'accent'
                          ? 'text-[#ffd180]'
                          : line.type === 'warn'
                            ? 'text-[#ff7a59]'
                            : 'text-[#cde7f5]/85'
                  }`}
                >
                  {line.text}
                </pre>
              ))}
            </div>

            {/* Live Tab autocomplete suggestion strip */}
            {suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/8 bg-[#071122]/90 px-4 py-1.5 font-mono text-[10px]">
                <span className="text-[#d7e5f8]/45">Tab:</span>
                {suggestions.map((s) => (
                  <button
                    key={s.cmd}
                    type="button"
                    onClick={() => {
                      setInput(s.cmd)
                      inputRef.current?.focus()
                    }}
                    className="rounded border border-[#00e5ff]/25 bg-[#00e5ff]/8 px-2 py-0.5 text-[#8ef0ff] hover:border-[#00e5ff]/60 hover:text-white"
                    title={s.desc}
                  >
                    {s.cmd}
                  </button>
                ))}
              </div>
            )}

            {/* Input bar with blinking cyan cursor */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const val = input
                setInput('')
                runCommand(val)
              }}
              className="flex items-center gap-2 border-t border-[#00e5ff]/20 bg-[#081224]/94 px-4 py-3"
            >
              <span className="font-mono text-xs text-[#00e5ff]">$</span>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="help | train speed 2 | neon cyan | blade-runner | world scan"
                aria-label="Terminal command input"
                className="flex-1 bg-transparent font-mono text-xs text-[#e8fbff] placeholder-[#7ceeff]/35 outline-none caret-[#00e5ff]"
              />
              <span className="h-3.5 w-1.5 animate-pulse bg-[#00e5ff]" aria-hidden="true" />
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

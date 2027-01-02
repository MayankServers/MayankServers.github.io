import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Terminal, X } from 'lucide-react'
import { profile, projects, skills } from '../data/content.js'
import { anime } from '../data/anime.js'
import { ambientAudio } from '../utils/ambientAudio.js'

const SECTIONS = ['home', 'about', 'journey', 'projects', 'skills', 'github', 'anime', 'contact']

function jumpTo(sectionId) {
  const el = document.getElementById(sectionId)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function RooftopTerminal({
  open,
  onClose,
  weather,
  onSetWeather,
  quality = 'high',
  onSetQuality,
  soundOn,
  onToggleSound,
  dronePov = false,
  onToggleDronePov,
  onDrinkEffect,
  unlockedCommands = [],
  pendingCommand = null,
  onClearPendingCommand,
}) {
  const [history, setHistory] = useState([
    { type: 'sys', text: 'SHINKAI ROOFTOP TERMINAL // v4.0 — DEL (IST)' },
    { type: 'sys', text: 'Type "help" for commands. Explore the rooftop & vending machine to unlock secrets.' },
  ])
  const [input, setInput] = useState('')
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

  const push = (...lines) => setHistory((prev) => [...prev, ...lines])

  const runCommand = async (raw) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    ambientAudio.playUiClick(720)
    const [cmd, ...rest] = trimmed.split(/\s+/)
    const arg = rest.join(' ')
    const lower = cmd.toLowerCase()

    push({ type: 'cmd', text: `mayank@rooftop:~$ ${trimmed}` })

    if (lower === 'help') {
      push(
        { type: 'out', text: 'Commands:' },
        { type: 'out', text: '  whoami              — Developer profile & stack' },
        { type: 'out', text: '  projects            — Active & past projects' },
        { type: 'out', text: '  skills              — Core technologies' },
        { type: 'out', text: `  anime <query>       — Search ${anime.length} watched anime titles` },
        { type: 'out', text: '  random              — Pick a random anime recommendation' },
        { type: 'out', text: '  weather <mode>      — dusk | drizzle | storm | auto' },
        { type: 'out', text: '  drone               — Toggle Drone POV camera mode' },
        { type: 'out', text: '  discoveries         — List unlocked secret commands' },
        { type: 'out', text: '  quality <mode>      — high | medium (3D renderer tier)' },
        { type: 'out', text: '  sound on | off      — Toggle ambient rain audio' },
        { type: 'out', text: '  goto <section>      — Jump to any section (home..contact)' },
        { type: 'out', text: '  clear | exit        — Clear buffer or close terminal' }
      )
    } else if (lower === 'whoami') {
      push(
        { type: 'accent', text: `${profile.name} — ${profile.role}` },
        { type: 'out', text: profile.intro },
        { type: 'out', text: `Anime watched: ${anime.length} · Email: ${profile.email}` }
      )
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
        const matches = anime.filter((a) => a.title.toLowerCase().includes(arg.toLowerCase())).slice(0, 8)
        if (!matches.length) {
          push({ type: 'warn', text: `No titles matched "${arg}".` })
        } else {
          matches.forEach((m) => push({ type: 'accent', text: `• ${m.title} [${m.genres.join(', ')}]` }))
        }
      }
    } else if (lower === 'random') {
      const pick = anime[Math.floor(Math.random() * anime.length)]
      push({ type: 'accent', text: `Tonight's pick: ${pick.title} (${pick.genres.join(', ')})` })
    } else if (lower === 'weather') {
      const mode = arg.toLowerCase()
      if (['dusk', 'drizzle', 'storm', 'auto'].includes(mode)) {
        onSetWeather(mode)
        push({
          type: 'accent',
          text:
            mode === 'auto'
              ? 'Rooftop atmosphere synced to AUTO (India Standard Time).'
              : `Rooftop atmosphere shifted to: ${mode.toUpperCase()}`,
        })
      } else {
        push({ type: 'warn', text: `Current: ${weather}. Choose: dusk | drizzle | storm | auto` })
      }
    } else if (lower === 'drone') {
      onToggleDronePov?.()
      push({ type: 'accent', text: `Drone POV mode: ${dronePov ? 'OFF' : 'ON'} (Press C or Esc anytime)` })
    } else if (lower === 'discoveries') {
      if (!unlockedCommands.length) {
        push({ type: 'out', text: 'No secrets unlocked yet. Dispense special drinks [E] or sweep the Drone Spotlight [C]!' })
      } else {
        push({ type: 'accent', text: `Unlocked commands (${unlockedCommands.length}): ${unlockedCommands.join(', ')}` })
      }
    } else if (lower === 'matcha') {
      onDrinkEffect?.('matcha')
      push(
        { type: 'accent', text: '[DEV MATCHA // MINT PROTOCOL]' },
        { type: 'out', text: 'Puddle reflections tinted emerald. Vending glow set to mint for ~9s.' }
      )
    } else if (lower === 'sunset') {
      onDrinkEffect?.('coral')
      push(
        { type: 'accent', text: '[CORAL BREW // AMBER OVERDRIVE]' },
        { type: 'out', text: 'Warm sunset amber wave washing across rooftop puddles & neon rails.' }
      )
    } else if (lower === 'thunder') {
      onDrinkEffect?.('storm')
      push(
        { type: 'accent', text: '[STORM SODA // SURGE DISCHARGE]' },
        { type: 'out', text: 'Distant lightning flash & electric-blue rooftop pulse triggered.' }
      )
    } else if (lower === 'egg') {
      push(
        { type: 'accent', text: '[NEO DELHI 2099 // DRAINAGE STENCIL]' },
        { type: 'out', text: 'You found the rooftop easter egg! Try "matcha", "sunset", "thunder", or "drone".' }
      )
    } else if (lower === 'coords') {
      push(
        { type: 'accent', text: '[WAYPOINT // DEV.LAB]' },
        { type: 'out', text: '28.6139° N, 77.2090° E — New Delhi, IN · Site: https://mayank.is-a.dev' }
      )
    } else if (lower === 'quality') {
      const mode = arg.toLowerCase()
      if (mode === 'high' || mode === 'medium') {
        onSetQuality?.(mode)
        push({ type: 'accent', text: `3D graphics quality set to: ${mode.toUpperCase()}` })
      } else {
        push({ type: 'warn', text: `Current: ${quality}. Choose: high | medium` })
      }
    } else if (lower === 'sound') {
      const mode = arg.toLowerCase()
      if (mode === 'on' && !soundOn) await onToggleSound(true)
      else if (mode === 'off' && soundOn) await onToggleSound(false)
      else if (!mode) await onToggleSound(!soundOn)
      push({ type: 'accent', text: `Ambient audio: ${mode === 'off' ? 'OFF' : mode === 'on' ? 'ON' : !soundOn ? 'ON' : 'OFF'}` })
    } else if (lower === 'goto') {
      const target = arg.toLowerCase()
      if (SECTIONS.includes(target)) {
        onClose()
        jumpTo(target)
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
      push({ type: 'warn', text: `Command not found: ${cmd}. Type "help" for commands.` })
    }
  }

  // Execute a command dispatched from VendingMachine or a rooftop discovery card
  useEffect(() => {
    if (open && pendingCommand) {
      runCommand(pendingCommand)
      onClearPendingCommand?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingCommand])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          data-lenis-prevent
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#080d18]/75 p-4 backdrop-blur-md"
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
            className="dusk-panel hud-corners relative flex h-[min(78vh,520px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-[0_32px_90px_rgba(0,0,0,0.65)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0d1526]/90 px-4 py-3">
              <div className="flex items-center gap-2.5 font-mono text-xs text-[#ffd180]">
                <Terminal size={14} className="text-[#ff7a59]" />
                <span>mayank@shinkai-roof:~</span>
                <span className="rounded bg-white/8 px-2 py-0.5 text-[10px] text-[#67d5ff] uppercase">{weather}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close terminal"
                className="rounded-lg p-1 text-[#d7e5f8]/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Output buffer */}
            <div ref={scrollRef} data-lenis-prevent className="crt-surface flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-4 py-4 font-mono text-xs leading-relaxed">
              {history.map((line, i) => (
                <pre
                  key={i}
                  className={`whitespace-pre-wrap break-words font-mono ${
                    line.type === 'cmd'
                      ? 'text-white'
                      : line.type === 'sys'
                        ? 'text-[#67d5ff]/85'
                        : line.type === 'accent'
                          ? 'text-[#ffd180]'
                          : line.type === 'warn'
                            ? 'text-[#ff7a59]'
                            : 'text-[#d7e5f8]/80'
                  }`}
                >
                  {line.text}
                </pre>
              ))}
            </div>

            {/* Input bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const val = input
                setInput('')
                runCommand(val)
              }}
              className="flex items-center gap-2 border-t border-white/10 bg-[#0d1524]/90 px-4 py-3"
            >
              <span className="font-mono text-xs text-[#ff7a59]">$</span>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="help | anime naruto | weather storm | random"
                aria-label="Terminal command input"
                className="flex-1 bg-transparent font-mono text-xs text-white placeholder-[#d7e5f8]/35 outline-none"
              />
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

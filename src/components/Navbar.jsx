import { useEffect, useRef, useState } from 'react'
import {
  Github, Mail, MessageCircle, Menu, X, Terminal, CloudRain, Sun, CloudLightning, Volume2, VolumeX, Film, Square, Crosshair, Clock,
} from 'lucide-react'
import { profile } from '../data/content.js'
import { ambientAudio } from '../utils/ambientAudio.js'
import { getIstClockSnapshot } from '../utils/istTime.js'

const allLinks = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Journey', href: '#journey' },
  { label: 'Projects', href: '#projects' },
  { label: 'Skills', href: '#skills' },
  { label: 'GitHub', href: '#github' },
  { label: 'Anime', href: '#anime' },
  { label: 'Contact', href: '#contact' },
]

function IstClockBadge() {
  const [snap, setSnap] = useState(() => getIstClockSnapshot())
  useEffect(() => {
    const id = setInterval(() => setSnap(getIstClockSnapshot()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <span
      className="font-mono hidden text-[10px] tracking-[0.12em] text-[#ffd180]/85 sm:block"
      title={`DEL // IST — ${snap.timeStr} · ${snap.dateStr}`}
    >
      DEL // IST {snap.timeStr}
    </span>
  )
}

export default function Navbar({
  weather,
  onCycleWeather,
  quality = 'high',
  onToggleQuality,
  onOpenTerminal,
  soundOn,
  onToggleSound,
  tourActive = false,
  onToggleTour,
  dronePov = false,
  onToggleDronePov,
  onClearOverlay,
}) {
  const [scrolled, setScrolled] = useState(false)
  const [scrollProg, setScrollProg] = useState(0)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('home')
  const [mixerOpen, setMixerOpen] = useState(false)
  const [volumes, setVolumes] = useState({ rain: 0.45, hum: 0.25, ui: 0.4 })
  const mixerRef = useRef(null)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      setScrolled(y > 36)
      setScrollProg(Math.max(0, Math.min(1, y / max)))
      if (y < 120) {
        setActive('home')
      } else if (window.innerHeight + y >= document.documentElement.scrollHeight - 40) {
        setActive('contact')
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const sections = allLinks.map((l) => document.querySelector(l.href)).filter(Boolean)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id)
        })
      },
      { rootMargin: '-25% 0px -50% 0px' }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onOutside = (e) => {
      if (mixerRef.current && !mixerRef.current.contains(e.target)) setMixerOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const WeatherIcon =
    weather === 'storm' ? CloudLightning : weather === 'drizzle' ? CloudRain : weather === 'auto' ? Clock : Sun
  const updateVol = (ch, val) => {
    const num = Number(val)
    setVolumes((prev) => ({ ...prev, [ch]: num }))
    ambientAudio.setVolume(ch, num)
  }

  return (
    <header
      className={`fixed top-3.5 left-1/2 z-50 w-[min(95%,82rem)] -translate-x-1/2 overflow-visible rounded-2xl transition-all duration-400 ${
        scrolled ? 'dusk-panel hud-corners' : 'glass'
      }`}
    >
      {/* Live scroll progress beam */}
      <div className="pointer-events-none absolute inset-x-4 top-0 h-[1.5px] overflow-hidden rounded-full bg-white/8" aria-hidden="true">
        <div
          className="h-full bg-gradient-to-r from-[#ff7a59] via-[#ffd180] to-[#67d5ff] transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollProg})`, transformOrigin: 'left' }}
        />
      </div>
      <nav className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5" aria-label="Main navigation">
        <a
          href="#home"
          className="flex shrink-0 items-center gap-2.5"
          onClick={() => {
            onClearOverlay?.()
            setOpen(false)
          }}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff7a59] to-[#ffd180] font-display text-base font-bold text-[#101829] shadow-[0_0_20px_rgba(255,122,89,0.4)]">
            M
          </span>
          <div className="leading-none">
            <span className="font-display block text-sm font-semibold tracking-wide text-white">
              {profile.shortName}
            </span>
            <IstClockBadge />
          </div>
        </a>

        <ul className="hidden items-center gap-0.5 lg:flex">
          {allLinks.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={() => {
                  onClearOverlay?.()
                  ambientAudio.playUiClick(620)
                }}
                className={`relative rounded-lg px-3 py-1.5 text-[13px] transition-colors duration-200 ${
                  active === l.href.slice(1) ? 'text-white' : 'text-[#d7e5f8]/70 hover:text-white'
                }`}
              >
                {l.label}
                <span
                  className={`absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-[#ff7a59] transition-opacity duration-200 ${
                    active === l.href.slice(1) ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5">
          {/* Lightweight 3D quality toggle (High / Medium) */}
          <button
            type="button"
            onClick={() => {
              ambientAudio.playUiClick(590)
              onToggleQuality()
            }}
            className={`hidden items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-all sm:flex ${
              quality === 'ultra' || quality === 'high'
                ? 'border-[#ff7a59]/35 bg-[#ff7a59]/10 text-[#ffd180] hover:border-[#ff7a59]/65'
                : quality === 'low'
                  ? 'border-white/10 bg-white/[0.03] text-[#d7e5f8]/55 hover:border-white/25 hover:text-white'
                  : 'border-[#00e5ff]/30 bg-[#00e5ff]/10 text-[#7ceeff] hover:border-[#00e5ff]/60 hover:text-white'
            }`}
            title="Cycle 3D Graphics Quality (Low / Balanced / Ultra)"
            aria-label={`Graphics quality: ${quality}. Click to switch.`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                quality === 'ultra' || quality === 'high'
                  ? 'bg-[#ff7a59]'
                  : quality === 'low'
                    ? 'bg-slate-400'
                    : 'bg-[#00e5ff]'
              }`}
            />
            <span className="hidden sm:inline">
              {quality === 'ultra' || quality === 'high' ? 'ULTRA' : quality === 'low' ? 'LOW' : 'BAL'}
            </span>
          </button>

          {/* Weather switcher (Dusk / Drizzle / Storm / Auto IST) */}
          <button
            type="button"
            onClick={() => {
              ambientAudio.playUiClick(540)
              onCycleWeather()
            }}
            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-all sm:px-2.5 ${
              weather === 'auto'
                ? 'border-[#00e5ff]/45 bg-[#00e5ff]/12 text-[#8ef0ff] hover:border-[#00e5ff]/75'
                : 'border-white/10 bg-white/[0.04] text-[#d7e5f8]/90 hover:border-[#ffd180]/45 hover:text-white'
            }`}
            title="Cycle lighting preset (Dusk / Drizzle / Storm / Auto IST)"
            aria-label={`Weather mode: ${weather === 'auto' ? 'auto IST' : weather}. Click to change.`}
          >
            <WeatherIcon size={13} className={weather === 'dusk' ? 'text-[#ffd180]' : weather === 'auto' ? 'text-[#00e5ff]' : 'text-[#67d5ff]'} />
            <span className="hidden sm:inline">{weather === 'auto' ? 'IST' : weather}</span>
          </button>

          {/* Interactive Drone POV toggle (C) */}
          <button
            type="button"
            onClick={() => {
              onToggleDronePov?.()
            }}
            aria-label={dronePov ? 'Exit drone POV' : 'Enter drone POV'}
            title={dronePov ? 'Exit Drone POV (C / Esc)' : 'Enter Companion Drone POV (C)'}
            className={`rounded-xl border p-2 transition-all ${
              dronePov
                ? 'border-[#00e5ff]/70 bg-[#00e5ff]/22 text-[#b9f6ff] shadow-[0_0_12px_rgba(0,229,255,0.3)]'
                : 'border-white/10 bg-white/[0.04] text-[#d7e5f8]/80 hover:border-[#00e5ff]/55 hover:text-[#7ceeff]'
            }`}
          >
            <Crosshair size={15} />
          </button>

          {/* Cinematic 15s Tour toggle */}
          <button
            type="button"
            onClick={() => {
              ambientAudio.playUiClick(650)
              onToggleTour?.()
            }}
            aria-label={tourActive ? 'Skip camera tour' : 'Watch 15-second camera tour'}
            title={tourActive ? 'Skip Camera Tour (Shift+T / Esc)' : 'Watch 15s Camera Tour (Shift+T)'}
            className={`hidden rounded-xl border p-2 transition-all sm:inline-flex ${
              tourActive
                ? 'border-[#ff762e]/60 bg-[#ff762e]/20 text-[#ffb86c]'
                : 'border-white/10 bg-white/[0.04] text-[#d7e5f8]/80 hover:border-[#00e5ff]/55 hover:text-[#7ceeff]'
            }`}
          >
            {tourActive ? <Square size={14} className="fill-current" /> : <Film size={15} />}
          </button>

          {/* Terminal trigger */}
          <button
            type="button"
            onClick={() => {
              ambientAudio.playUiClick(680)
              onOpenTerminal()
            }}
            aria-label="Open interactive terminal"
            title="Rooftop Terminal (Ctrl+K or `)"
            className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-[#d7e5f8]/80 transition-all hover:border-[#ff7a59]/50 hover:text-[#ffd180]"
          >
            <Terminal size={15} />
          </button>

          {/* 3-Channel Sound Mixer */}
          <div className="relative" ref={mixerRef}>
            <button
              type="button"
              onClick={() => setMixerOpen((v) => !v)}
              aria-label="Open ambient sound mixer"
              title="3-Channel Ambient Sound Mixer"
              className={`rounded-xl border p-2 transition-all ${
                soundOn
                  ? 'border-[#67d5ff]/45 bg-[#67d5ff]/12 text-[#67d5ff]'
                  : 'border-white/10 bg-white/[0.04] text-[#d7e5f8]/75 hover:border-white/25 hover:text-white'
              }`}
            >
              {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>

            {mixerOpen && (
              <div className="dusk-panel absolute right-0 top-full mt-2.5 w-60 rounded-2xl p-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-[#ffd180] uppercase">Audio Mixer</span>
                  <button
                    type="button"
                    onClick={() => onToggleSound(!soundOn)}
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase transition-colors ${
                      soundOn ? 'bg-[#67d5ff]/20 text-[#67d5ff]' : 'bg-white/10 text-[#d7e5f8]/70'
                    }`}
                  >
                    {soundOn ? 'Mute' : 'Enable'}
                  </button>
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    { key: 'rain', label: 'Rain' },
                    { key: 'hum', label: 'City Hum' },
                    { key: 'ui', label: 'UI Clicks' },
                  ].map((ch) => (
                    <label key={ch.key} className="block">
                      <div className="mb-1 flex justify-between font-mono text-[10px] text-[#d7e5f8]/75">
                        <span>{ch.label}</span>
                        <span>{Math.round(volumes[ch.key] * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={volumes[ch.key]}
                        onChange={(e) => updateVol(ch.key, e.target.value)}
                        className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-[#ff7a59]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <a
            href={profile.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile"
            className="hidden rounded-xl p-2 text-[#d7e5f8]/75 transition-all hover:bg-white/8 hover:text-white sm:block"
          >
            <Github size={16} />
          </a>

          <button
            type="button"
            className="rounded-xl p-2 text-[#d7e5f8] lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div
        className={`dusk-panel absolute inset-x-3 top-full mt-2 overflow-hidden rounded-2xl bg-[#071020]/95 backdrop-blur-xl transition-all duration-300 lg:hidden ${
          open ? 'max-h-[80vh] opacity-100' : 'pointer-events-none max-h-0 opacity-0'
        }`}
      >
        <ul className="flex flex-col gap-1 p-3">
          {allLinks.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={() => setOpen(false)}
                className={`block rounded-xl px-4 py-2.5 text-sm transition-colors ${
                  active === l.href.slice(1) ? 'bg-white/8 text-white' : 'text-[#d7e5f8]/80'
                }`}
              >
                {l.label}
              </a>
            </li>
          ))}
          <li className="mt-1 flex flex-wrap items-center gap-2 border-t border-white/10 px-4 pt-3 pb-1 sm:hidden">
            <button
              type="button"
              onClick={() => {
                ambientAudio.playUiClick(590)
                onToggleQuality()
              }}
              className="rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#7ceeff] uppercase"
            >
              Quality: {quality === 'ultra' || quality === 'high' ? 'ULTRA' : quality === 'low' ? 'LOW' : 'BAL'}
            </button>
            <button
              type="button"
              onClick={() => {
                ambientAudio.playUiClick(650)
                setOpen(false)
                onToggleTour?.()
              }}
              className="rounded-lg border border-[#ff7a59]/35 bg-[#ff7a59]/12 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#ffd180] uppercase"
            >
              {tourActive ? 'Skip Intro' : 'Cinematic Tour'}
            </button>
          </li>
          <li className="mt-1 flex items-center gap-4 border-t border-white/10 px-4 pt-3 pb-1 text-xs text-[#d7e5f8]/80">
            <a href={profile.github} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5">
              <Github size={15} /> GitHub
            </a>
            <a href={`mailto:${profile.email}`} className="flex items-center gap-1.5">
              <Mail size={15} /> Email
            </a>
            <a href={profile.discordUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5">
              <MessageCircle size={15} /> Discord
            </a>
          </li>
        </ul>
      </div>
    </header>
  )
}

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Sparkles,
  CloudRain,
  Terminal,
  Volume2,
  VolumeX,
  X,
  CupSoda,
  FolderGit2,
  Cpu,
  ArrowUpRight,
} from 'lucide-react'
import { anime } from '../data/anime.js'
import { projects, skills } from '../data/content.js'
import { fetchAnimeMetadata } from '../data/animeApi.js'
import { ambientAudio } from '../utils/ambientAudio.js'

const DRINKS = [
  { id: 'project', name: 'Build Cola', note: 'Dispense a random project can', color: '#ff7a59', icon: FolderGit2 },
  { id: 'skill', name: 'Stack Surge', note: 'Dispense a random skill can', color: '#67d5ff', icon: Cpu },
  { id: 'anime', name: 'Coral Brew', note: 'Random anime pick', color: '#ffd180', icon: Sparkles },
  { id: 'weather', name: 'Storm Soda', note: 'Cycle rooftop weather', color: '#8bd7c7', icon: CloudRain },
  { id: 'terminal', name: 'Dev Matcha', note: 'Launch CLI terminal', color: '#f6a88a', icon: Terminal },
  { id: 'audio', name: 'Sky Tonic', note: 'Toggle ambient audio', color: '#a5b4fc', icon: Volume2 },
]

export default function VendingMachine({
  open = false,
  onToggle,
  onClose,
  weather,
  onCycleWeather,
  onOpenTerminal,
  soundOn,
  onToggleSound,
  hideTrigger = false,
}) {
  const [dispensed, setDispensed] = useState(null)
  const [loadingPick, setLoadingPick] = useState(false)
  const [dropKey, setDropKey] = useState(0)

  const triggerDrop = (payload) => {
    setDropKey((k) => k + 1)
    setDispensed(payload)
  }

  const handleDrink = async (id) => {
    ambientAudio.playUiClick(580)
    if (id === 'project') {
      const pool = projects.filter((p) => p.featured || p.status === 'Active')
      const source = pool.length > 0 ? pool : projects
      const pick = source[Math.floor(Math.random() * source.length)]
      triggerDrop({
        kind: 'can',
        badge: 'PROJECT CAN // 01',
        accent: '#ff7a59',
        title: pick.title,
        text: pick.description,
        tags: pick.tech,
        cta: pick.links?.[0]?.href ? { label: pick.links[0].label, href: pick.links[0].href, external: true } : { label: 'View Projects', href: '#projects', external: false },
      })
    } else if (id === 'skill') {
      const pick = skills[Math.floor(Math.random() * skills.length)]
      triggerDrop({
        kind: 'can',
        badge: 'SKILL CAN // 02',
        accent: pick.color === '#FFFFFF' ? '#67d5ff' : pick.color,
        title: pick.name,
        text: pick.desc,
        tags: ['Production Stack', '¥130'],
        cta: { label: 'Explore Skills', href: '#skills', external: false },
      })
    } else if (id === 'weather') {
      const next = onCycleWeather()
      triggerDrop({ kind: 'msg', title: 'Storm Soda', text: `Atmosphere set to ${next.toUpperCase()}.` })
    } else if (id === 'terminal') {
      onClose?.()
      onOpenTerminal()
    } else if (id === 'audio') {
      const next = await onToggleSound(!soundOn)
      triggerDrop({ kind: 'msg', title: 'Sky Tonic', text: next ? 'Ambient rooftop audio ON.' : 'Ambient audio muted.' })
    } else if (id === 'anime') {
      const pick = anime[Math.floor(Math.random() * anime.length)]
      setLoadingPick(true)
      triggerDrop({ kind: 'anime', title: pick.title, genres: pick.genres, meta: null })
      try {
        await fetchAnimeMetadata([pick.title], (_, meta) => {
          setDispensed({ kind: 'anime', title: pick.title, genres: pick.genres, meta })
        })
      } finally {
        setLoadingPick(false)
      }
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="dusk-panel hud-corners relative mb-3 w-[min(92vw,328px)] overflow-hidden rounded-2xl border border-white/18 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.72)]"
            style={{ backgroundColor: 'rgba(11, 18, 33, 0.94)' }}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#67d5ff] uppercase">
                  Inspect Mode · [E] / Esc
                </p>
                <p className="font-display text-sm font-semibold text-white">Rooftop Vending Dispenser</p>
              </div>
              <button
                type="button"
                onClick={() => onClose?.()}
                aria-label="Close vending machine"
                className="rounded-lg p-1 text-[#d7e5f8]/60 hover:bg-white/10 hover:text-white"
              >
                <X size={15} />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-1.5">
              {DRINKS.map((drink) => {
                const Icon = drink.id === 'audio' ? (soundOn ? Volume2 : VolumeX) : drink.icon
                return (
                  <button
                    key={drink.id}
                    type="button"
                    onClick={() => handleDrink(drink.id)}
                    className="group flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-left transition-all hover:border-white/20 hover:bg-white/[0.08]"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105"
                      style={{ background: `${drink.color}22`, color: drink.color }}
                    >
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white">{drink.name}</p>
                      <p className="truncate text-[10px] text-[#d7e5f8]/60">
                        {drink.id === 'weather' ? `Current: ${weather}` : drink.note}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>

            <AnimatePresence mode="wait">
              {dispensed && (
                <motion.div
                  key={dropKey}
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  className="mt-3 rounded-xl border border-white/12 bg-[#0a111f]/90 p-3"
                >
                  {dispensed.kind === 'can' ? (
                    <div className="flex gap-3">
                      {/* Collectible metallic soda can miniature */}
                      <div
                        className="relative flex h-20 w-12 shrink-0 flex-col items-center justify-between overflow-hidden rounded-md border border-white/20 p-1 shadow-inner"
                        style={{
                          background: `linear-gradient(160deg, ${dispensed.accent}cc 0%, #162238 58%, ${dispensed.accent}88 100%)`,
                        }}
                      >
                        <span className="h-1.5 w-full rounded-t-sm bg-gradient-to-b from-slate-200 to-slate-400" />
                        <span className="rotate-[-90deg] font-mono text-[8px] font-bold tracking-widest text-white/95 uppercase whitespace-nowrap">
                          {dispensed.title.split(' ')[0].slice(0, 7)}
                        </span>
                        <span className="h-1 w-full rounded-b-sm bg-slate-400/80" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className="font-mono text-[9px] tracking-[0.16em] uppercase"
                          style={{ color: dispensed.accent }}
                        >
                          {dispensed.badge}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-white">{dispensed.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-[#d7e5f8]/75">
                          {dispensed.text}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {dispensed.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-[#d7e5f8]/80"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        {dispensed.cta && (
                          <a
                            href={dispensed.cta.href}
                            target={dispensed.cta.external ? '_blank' : undefined}
                            rel={dispensed.cta.external ? 'noopener noreferrer' : undefined}
                            onClick={() => {
                              if (!dispensed.cta.external) onClose?.()
                            }}
                            className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] text-[#ffd180] hover:text-white"
                          >
                            {dispensed.cta.label}
                            <ArrowUpRight size={11} />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : dispensed.kind === 'anime' ? (
                    <div className="flex gap-3">
                      {dispensed.meta?.poster && (
                        <img
                          src={dispensed.meta.poster}
                          alt={dispensed.title}
                          className="h-20 w-14 shrink-0 rounded-md object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-mono text-[9px] tracking-widest text-[#ff7a59] uppercase">
                          {loadingPick ? 'Dispensing...' : 'Tonight’s Pick'}
                        </p>
                        <p className="line-clamp-2 text-xs font-semibold text-white">{dispensed.title}</p>
                        <p className="mt-0.5 text-[10px] text-[#d7e5f8]/60">{dispensed.genres.join(' · ')}</p>
                        {dispensed.meta?.score && (
                          <p className="mt-1 font-mono text-[10px] text-[#ffd180]">Score {dispensed.meta.score} / 10</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="font-mono text-[9px] tracking-widest text-[#ffd180] uppercase">{dispensed.title}</p>
                      <p className="mt-0.5 text-xs text-[#d7e5f8]/85">{dispensed.text}</p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {!hideTrigger && (
        <button
          type="button"
          onClick={() => {
            ambientAudio.playUiClick(520)
            onToggle?.()
          }}
          className={`vending-pill dusk-panel group flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-all hover:border-[#ff7a59]/75 hover:text-[#ffd180] ${
            open ? 'border-[#ff7a59]/80 text-[#ffd180]' : 'border-white/15 text-white'
          }`}
          aria-expanded={open}
          aria-label="Inspect rooftop vending machine (Press E)"
        >
          <CupSoda size={14} className="text-[#ff7a59] transition-transform group-hover:rotate-12" />
          <span className="hidden sm:inline">{open ? 'Exit Inspect' : 'Inspect Vending'}</span>
          <kbd className="rounded border border-white/15 bg-white/8 px-1.5 py-0.5 font-mono text-[10px] text-[#ffd180]">
            E
          </kbd>
        </button>
      )}
    </div>
  )
}

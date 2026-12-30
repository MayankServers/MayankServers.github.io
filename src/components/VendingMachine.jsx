import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles, CloudRain, Terminal, Volume2, VolumeX, Radio, X, CupSoda } from 'lucide-react'
import { anime } from '../data/anime.js'
import { fetchAnimeMetadata } from '../data/animeApi.js'
import { ambientAudio } from '../utils/ambientAudio.js'

const DRINKS = [
  { id: 'anime', name: 'Coral Brew', note: 'Random anime pick', color: '#ff7a59', icon: Sparkles },
  { id: 'weather', name: 'Storm Soda', note: 'Cycle rooftop weather', color: '#67d5ff', icon: CloudRain },
  { id: 'terminal', name: 'Dev Matcha', note: 'Launch CLI terminal', color: '#ffd180', icon: Terminal },
  { id: 'audio', name: 'Sky Tonic', note: 'Toggle ambient audio', color: '#8bd7c7', icon: Volume2 },
  { id: 'contact', name: 'Starlight', note: 'Jump to radio tower', color: '#f6a88a', icon: Radio },
]

export default function VendingMachine({ weather, onCycleWeather, onOpenTerminal, soundOn, onToggleSound }) {
  const [open, setOpen] = useState(false)
  const [dispensed, setDispensed] = useState(null)
  const [loadingPick, setLoadingPick] = useState(false)

  const handleDrink = async (id) => {
    ambientAudio.playUiClick(580)
    if (id === 'weather') {
      const next = onCycleWeather()
      setDispensed({ kind: 'msg', title: 'Storm Soda', text: `Atmosphere set to ${next.toUpperCase()}.` })
    } else if (id === 'terminal') {
      setOpen(false)
      onOpenTerminal()
    } else if (id === 'audio') {
      const next = await onToggleSound(!soundOn)
      setDispensed({ kind: 'msg', title: 'Sky Tonic', text: next ? 'Ambient rooftop audio ON.' : 'Ambient audio muted.' })
    } else if (id === 'contact') {
      setOpen(false)
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
    } else if (id === 'anime') {
      const pick = anime[Math.floor(Math.random() * anime.length)]
      setLoadingPick(true)
      setDispensed({ kind: 'anime', title: pick.title, genres: pick.genres, meta: null })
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
            className="dusk-panel hud-corners relative mb-3 w-[min(90vw,310px)] overflow-hidden rounded-2xl border border-white/18 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.7)]"
            style={{ backgroundColor: 'rgba(13, 21, 38, 0.94)' }}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#67d5ff] uppercase">Rooftop Dispenser</p>
                <p className="font-display text-sm font-semibold text-white">Vending Machine</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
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
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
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

            {dispensed && (
              <div className="mt-3 rounded-xl border border-white/10 bg-[#0d1524]/80 p-3">
                {dispensed.kind === 'anime' ? (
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
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => {
          ambientAudio.playUiClick(520)
          setOpen((v) => !v)
        }}
        className="dusk-panel flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-2 text-xs font-medium text-white shadow-[0_12px_36px_rgba(0,0,0,0.4)] transition-all hover:border-[#ff7a59]/60 hover:text-[#ffd180]"
        aria-expanded={open}
        aria-label="Open rooftop vending machine"
      >
        <CupSoda size={14} className="text-[#ff7a59]" />
        <span className="hidden sm:inline">Vending</span>
      </button>
    </div>
  )
}

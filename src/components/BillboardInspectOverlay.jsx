import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Film,
  Pause,
  Play,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import { profile, projects } from '../data/content.js'
import { anime as animeList } from '../data/anime.js'
import { fetchAnimeMetadata } from '../data/animeApi.js'
import { ambientAudio } from '../utils/ambientAudio.js'
import animeBillboardArt from '../assets/anime-billboard-art.jpg'
import neoTowerAd from '../assets/neo-tower-ad.jpg'

const LOCAL_GALLERY_SLIDES = [
  {
    id: 'local-cinema',
    title: 'Neo Delhi Rooftop Cinema',
    subtitle: 'Local rooftop display art',
    genres: ['Cyberpunk', 'Rooftop Visual'],
    image: animeBillboardArt,
    isLocal: true,
  },
  {
    id: 'local-tower',
    title: 'Neo Delhi Tower Ad',
    subtitle: 'Local skyline display art',
    genres: ['Skyline', 'Neon Projection'],
    image: neoTowerAd,
    isLocal: true,
  },
]

const FEATURED_ANIME = animeList.slice(0, 8)
const TOUR_SECONDS = 15

export default function BillboardInspectOverlay({
  activeInspect = null,
  onClose,
  onNavigate,
  tourActive = false,
  tourLabel = '',
  onStopTour,
}) {
  const [projIdx, setProjIdx] = useState(0)
  const [autoRotate, setAutoRotate] = useState(true)
  const [animeIdx, setAnimeIdx] = useState(0)
  const [animeMeta, setAnimeMeta] = useState({})

  // Build real anime slides: local rooftop art first + real watched titles (posters populated if AniList is reachable)
  const animeSlides = useMemo(() => {
    const seriesSlides = FEATURED_ANIME.map((entry, idx) => {
      const meta = animeMeta[entry.title]
      return {
        id: `series-${idx}`,
        title: entry.title,
        genres: entry.genres || [],
        image: meta?.poster || (idx % 2 === 0 ? animeBillboardArt : neoTowerAd),
        hasLivePoster: Boolean(meta?.poster),
        year: meta?.year || null,
        episodes: meta?.episodes || null,
        studio: meta?.studios?.[0] || null,
        url: meta?.url || null,
        isLocal: false,
      }
    })
    return [...LOCAL_GALLERY_SLIDES, ...seriesSlides]
  }, [animeMeta])

  // Lazily fetch real AniList posters only when ANIME 129+ billboard is inspected (graceful offline fallback)
  useEffect(() => {
    if (activeInspect !== 'anime') return
    let cancelled = false
    const titles = FEATURED_ANIME.map((item) => item.title)
    fetchAnimeMetadata(titles, (title, meta) => {
      if (cancelled) return
      setAnimeMeta((prev) => ({ ...prev, [title]: meta }))
    }).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeInspect])

  // Rotate real DEV.LAB project preview cards every 4.5s while inspecting
  useEffect(() => {
    if (activeInspect !== 'devlab' || !autoRotate) return
    const id = setInterval(() => {
      setProjIdx((prev) => (prev + 1) % projects.length)
    }, 4500)
    return () => clearInterval(id)
  }, [activeInspect, autoRotate])

  // Keyboard navigation while inspecting billboards (Arrows cycle, Enter opens target section)
  useEffect(() => {
    if (activeInspect !== 'devlab' && activeInspect !== 'anime') return
    const onKey = (e) => {
      const tag = document.activeElement?.tagName
      const inInteractive =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        document.activeElement?.isContentEditable
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        ambientAudio.playUiClick(640)
        if (activeInspect === 'devlab') {
          setProjIdx((p) => (p + 1) % projects.length)
        } else {
          setAnimeIdx((p) => (p + 1) % animeSlides.length)
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        ambientAudio.playUiClick(580)
        if (activeInspect === 'devlab') {
          setProjIdx((p) => (p - 1 + projects.length) % projects.length)
        } else {
          setAnimeIdx((p) => (p - 1 + animeSlides.length) % animeSlides.length)
        }
      } else if (e.key === 'Enter' && !inInteractive) {
        e.preventDefault()
        ambientAudio.playUiClick(740)
        onNavigate?.(activeInspect === 'devlab' ? '#projects' : '#anime')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeInspect, animeSlides.length, onNavigate])

  const activeProject = projects[projIdx] || projects[0]
  const activeSlide = animeSlides[animeIdx] || animeSlides[0]
  const isDevLab = activeInspect === 'devlab'
  const isAnime = activeInspect === 'anime'

  return (
    <>
      {/* Interactive Billboard Inspection HUD */}
      <AnimatePresence mode="wait">
        {isDevLab && (
          <motion.aside
            key="inspect-devlab"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="pointer-events-auto fixed bottom-5 left-4 z-40 max-h-[72dvh] w-[min(92vw,420px)] overflow-y-auto overscroll-contain rounded-2xl border border-[#00e5ff]/40 bg-[#07101f]/88 p-4 shadow-[0_18px_54px_rgba(0,0,0,0.65),0_0_28px_rgba(0,229,255,0.16)] backdrop-blur-xl sm:bottom-6 sm:left-6 sm:p-5"
            aria-label="DEV.LAB interactive billboard preview"
          >
            {/* Subtle cyan scanline texture */}
            <div
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-[0.06]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(0,229,255,0.9) 0px, rgba(0,229,255,0.9) 1px, transparent 1px, transparent 4px)',
              }}
              aria-hidden="true"
            />

            <div className="relative">
              <div className="flex items-center justify-between gap-2 border-b border-[#00e5ff]/20 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#ff762e]/45 bg-[#ff762e]/15 text-[#ffb86c]">
                    <Terminal size={14} />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.2em] text-[#00e5ff] uppercase">
                      DEV.LAB // {String(projIdx + 1).padStart(2, '0')}/{String(projects.length).padStart(2, '0')}
                    </p>
                    <p className="text-[11px] text-[#d7e5f8]/65">Live Portfolio Terminal</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(580)
                      setAutoRotate((v) => !v)
                    }}
                    className="rounded-lg border border-white/12 bg-white/[0.04] p-1.5 text-[#d7e5f8]/80 transition-colors hover:border-[#00e5ff]/50 hover:text-white"
                    aria-label={autoRotate ? 'Pause project rotation' : 'Resume project rotation'}
                    title={autoRotate ? 'Pause auto-rotate' : 'Resume auto-rotate'}
                  >
                    {autoRotate ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(480)
                      onClose?.()
                    }}
                    className="rounded-lg border border-white/12 bg-white/[0.04] p-1.5 text-[#d7e5f8]/80 transition-colors hover:border-[#ff762e]/55 hover:text-white"
                    aria-label="Close DEV.LAB preview and return to rooftop"
                    title="Return to rooftop (Esc)"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Active real project card */}
              <div className="mt-3.5 rounded-xl border border-white/10 bg-[#0b172b]/80 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold leading-tight text-white">
                    {activeProject.title}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase ${
                      activeProject.status === 'Active'
                        ? 'border-[#00e5ff]/45 bg-[#00e5ff]/12 text-[#7ceeff]'
                        : 'border-[#ff762e]/35 bg-[#ff762e]/10 text-[#ffb86c]'
                    }`}
                  >
                    {activeProject.status}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#d7e5f8]/82">
                  {activeProject.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {activeProject.tech.map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-[#00e5ff]/20 bg-[#00e5ff]/[0.07] px-2 py-0.5 font-mono text-[10px] text-[#9eeeff]"
                    >
                      {t}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-[11px]">
                  {activeProject.links?.[0] ? (
                    <a
                      href={activeProject.links[0].href}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => ambientAudio.playUiClick(700)}
                      className="inline-flex items-center gap-1 font-mono text-[#ffb86c] transition-colors hover:text-white"
                    >
                      {activeProject.links[0].label}
                      <ArrowUpRight size={12} />
                    </a>
                  ) : (
                    <span className="font-mono text-[#d7e5f8]/55">
                      {activeProject.domain || 'Archived service'}
                    </span>
                  )}
                  <span className="font-mono text-[10px] text-[#d7e5f8]/45">
                    ← → switch
                  </span>
                </div>
              </div>

              {/* Real portfolio statistics from profile.stats */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {profile.stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-2 text-center"
                  >
                    <p className="font-display text-sm font-bold text-[#ffd180]">{stat.value}</p>
                    <p className="mt-0.5 font-mono text-[9px] leading-tight text-[#d7e5f8]/62 uppercase">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              {/* Footer controls */}
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(560)
                      setProjIdx((p) => (p - 1 + projects.length) % projects.length)
                    }}
                    className="rounded-lg border border-white/12 bg-white/[0.05] p-2 text-[#d7e5f8] transition-colors hover:border-[#00e5ff]/50 hover:text-white"
                    aria-label="Previous project"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(620)
                      setProjIdx((p) => (p + 1) % projects.length)
                    }}
                    className="rounded-lg border border-white/12 bg-white/[0.05] p-2 text-[#d7e5f8] transition-colors hover:border-[#00e5ff]/50 hover:text-white"
                    aria-label="Next project"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.playUiClick(740)
                    onNavigate?.('#projects')
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#ff762e]/50 bg-[#ff762e]/20 px-3.5 py-2 font-mono text-[11px] font-medium text-[#ffe3c7] transition-all hover:bg-[#ff762e]/32 hover:text-white"
                >
                  Open Projects Lab
                  <CornerDownLeft size={12} />
                </button>
              </div>
            </div>
          </motion.aside>
        )}

        {isAnime && (
          <motion.aside
            key="inspect-anime"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="pointer-events-auto fixed bottom-5 left-4 z-40 max-h-[74dvh] w-[min(92vw,420px)] overflow-y-auto overscroll-contain rounded-2xl border border-[#00e5ff]/45 bg-[#090d22]/88 p-4 shadow-[0_18px_54px_rgba(0,0,0,0.68),0_0_28px_rgba(255,32,200,0.18)] backdrop-blur-xl sm:bottom-6 sm:left-6 sm:p-5"
            aria-label="ANIME 129+ interactive billboard showcase"
          >
            <div
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-[0.06]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(255,32,200,0.85) 0px, rgba(255,32,200,0.85) 1px, transparent 1px, transparent 4px)',
              }}
              aria-hidden="true"
            />

            <div className="relative">
              <div className="flex items-center justify-between gap-2 border-b border-[#ff20c8]/25 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/15 text-[#7ceeff]">
                    <Sparkles size={14} />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.2em] text-[#ff73e2] uppercase">
                      ANIME {animeList.length}+ // {String(animeIdx + 1).padStart(2, '0')}/{String(animeSlides.length).padStart(2, '0')}
                    </p>
                    <p className="text-[11px] text-[#d7e5f8]/65">Rooftop Cinema Gallery</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.playUiClick(480)
                    onClose?.()
                  }}
                  className="rounded-lg border border-white/12 bg-white/[0.04] p-1.5 text-[#d7e5f8]/80 transition-colors hover:border-[#ff20c8]/55 hover:text-white"
                  aria-label="Close ANIME 129+ showcase and return to rooftop"
                  title="Return to rooftop (Esc)"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Artwork preview panel */}
              <div className="relative mt-3.5 overflow-hidden rounded-xl border border-white/12 bg-[#060917]">
                <img
                  src={activeSlide.image}
                  alt={activeSlide.title}
                  className="h-40 w-full object-cover transition-transform duration-500"
                  loading="eager"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060917]/92 via-[#060917]/20 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute right-2.5 top-2.5 rounded-full border border-white/15 bg-[#071022]/80 px-2 py-0.5 font-mono text-[9px] text-[#7ceeff] uppercase backdrop-blur-sm">
                  {activeSlide.isLocal
                    ? 'Local Art'
                    : activeSlide.hasLivePoster
                      ? 'AniList Poster'
                      : 'Local Fallback'}
                </div>
                <div className="absolute inset-x-3 bottom-2.5">
                  <h3 className="font-display text-base font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                    {activeSlide.title}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {activeSlide.genres.slice(0, 3).map((g) => (
                      <span
                        key={g}
                        className="rounded border border-[#ff20c8]/30 bg-[#ff20c8]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#ffc4f2]"
                      >
                        {g}
                      </span>
                    ))}
                    {activeSlide.year && (
                      <span className="font-mono text-[10px] text-[#d7e5f8]/75">
                        {activeSlide.year}
                        {activeSlide.episodes ? ` · ${activeSlide.episodes} eps` : ''}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono text-[#d7e5f8]/60">
                <span>
                  {activeSlide.studio
                    ? `Studio: ${activeSlide.studio}`
                    : activeSlide.isLocal
                      ? activeSlide.subtitle
                      : 'From watched collection list'}
                </span>
                {activeSlide.url && (
                  <a
                    href={activeSlide.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-[#7ceeff] hover:text-white"
                  >
                    AniList <ArrowUpRight size={10} />
                  </a>
                )}
              </div>

              {/* Controls */}
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(560)
                      setAnimeIdx((p) => (p - 1 + animeSlides.length) % animeSlides.length)
                    }}
                    className="rounded-lg border border-white/12 bg-white/[0.05] p-2 text-[#d7e5f8] transition-colors hover:border-[#00e5ff]/55 hover:text-white"
                    aria-label="Previous anime artwork"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(620)
                      setAnimeIdx((p) => (p + 1) % animeSlides.length)
                    }}
                    className="rounded-lg border border-white/12 bg-white/[0.05] p-2 text-[#d7e5f8] transition-colors hover:border-[#00e5ff]/55 hover:text-white"
                    aria-label="Next anime artwork"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.playUiClick(740)
                    onNavigate?.('#anime')
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#00e5ff]/50 bg-[#00e5ff]/18 px-3.5 py-2 font-mono text-[11px] font-medium text-[#b9f6ff] transition-all hover:bg-[#00e5ff]/30 hover:text-white"
                >
                  Open Anime Cinema
                  <CornerDownLeft size={12} />
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Active 15-Second Cinematic Tour HUD */}
      <AnimatePresence>
        {tourActive && (
          <motion.div
            key="tour-hud"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.28 }}
            className="pointer-events-auto fixed bottom-6 left-1/2 z-40 w-[min(92vw,440px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-[#00e5ff]/38 bg-[#07101f]/86 px-4 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.65),0_0_24px_rgba(0,229,255,0.16)] backdrop-blur-xl"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Film size={14} className="shrink-0 text-[#00e5ff]" />
                <span className="truncate font-mono text-[11px] tracking-[0.12em] text-white uppercase">
                  {tourLabel || '01/09 · Wet Rooftop Deck'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playUiClick(500)
                  onStopTour?.()
                }}
                className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#ffd180] uppercase transition-colors hover:border-[#ff762e]/60 hover:bg-[#ff762e]/20 hover:text-white"
              >
                Skip Intro
              </button>
            </div>
            <div className="mt-2.5 h-[2px] w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: TOUR_SECONDS, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full bg-gradient-to-r from-[#00e5ff] via-[#ff20c8] to-[#ff762e]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

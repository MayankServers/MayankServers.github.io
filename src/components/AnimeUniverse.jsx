import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, Star, Clapperboard, Tv, CalendarDays, Shuffle } from 'lucide-react'
import { anime, animeGenres } from '../data/anime.js'
import { fetchAnimeMetadata } from '../data/animeApi.js'
import { ambientAudio } from '../utils/ambientAudio.js'

function Poster({ item, meta, onOpen, onMetadata }) {
  const [imageFailed, setImageFailed] = useState(false)
  const cardRef = useRef(null)

  useEffect(() => {
    const card = cardRef.current
    if (!card) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          onMetadata(item.title)
          observer.disconnect()
        }
      },
      { rootMargin: '320px' }
    )
    observer.observe(card)
    return () => observer.disconnect()
  }, [item.title, onMetadata])

  return (
    <motion.button
      ref={cardRef}
      layout
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => {
        ambientAudio.playUiClick(580)
        onOpen({ ...item, ...meta })
      }}
      className="group relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/12 bg-[#142038] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff7a59]"
      aria-label={`View details for ${item.title}`}
    >
      {meta?.poster && !imageFailed ? (
        <img
          src={meta.poster}
          alt={`${item.title} poster`}
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_at_top,#2f3f60_0%,#18233a_55%,#0e1627_100%)] p-3 text-center">
          <span className="font-display text-3xl font-bold tracking-widest text-[#ffd180]/80">
            {item.title.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
          </span>
          <Clapperboard size={17} className="text-[#ff7a59]/65" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c1324] via-transparent to-transparent opacity-80" />
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="line-clamp-2 text-xs font-medium leading-snug text-white">{item.title}</p>
        {meta?.score && (
          <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#ffd180]">
            <Star size={9} fill="currentColor" /> {meta.score}
          </p>
        )}
      </div>
      <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/0 transition-all duration-300 group-hover:ring-[#ff7a59]/75 group-hover:shadow-[0_0_26px_rgba(255,122,89,0.28)]" />
    </motion.button>
  )
}

function DetailModal({ entry, onClose }) {
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  if (!entry) return null
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#080d18]/85 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${entry.title} details`}
    >
      <motion.div
        initial={{ opacity: 0, y: 32, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.96 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="dusk-panel glow-border relative grid max-h-[85vh] w-full max-w-2xl gap-6 overflow-y-auto rounded-3xl p-6 sm:grid-cols-[200px_1fr] sm:p-8"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#d7e5f8]/70 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Close details"
        >
          <X size={18} />
        </button>

        <div className="mx-auto w-40 shrink-0 sm:mx-0 sm:w-full">
          {entry.poster && !imageFailed ? (
            <img
              src={entry.poster}
              alt={`${entry.title} poster`}
              onError={() => setImageFailed(true)}
              className="w-full rounded-xl border border-white/12 shadow-xl"
            />
          ) : (
            <div className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-3 rounded-xl bg-[#18233a] p-4 text-center">
              <span className="font-display text-4xl font-bold text-[#ffd180]/80">
                {entry.title.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
              </span>
              <Clapperboard size={20} className="text-[#ff7a59]/65" />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="font-display pr-8 text-2xl font-bold leading-tight text-white">{entry.title}</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-[#67d5ff]/14 px-3 py-1 font-mono text-[10px] text-[#67d5ff]">
              <Tv size={11} /> {entry.status || 'Watched'}
            </span>
            {entry.score && (
              <span className="flex items-center gap-1.5 rounded-full bg-[#ffd180]/14 px-3 py-1 font-mono text-[10px] text-[#ffd180]">
                <Star size={11} fill="currentColor" /> {entry.score} / 10
              </span>
            )}
            {entry.year && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 font-mono text-[10px] text-[#d7e5f8]">
                <CalendarDays size={11} /> {entry.year}
              </span>
            )}
            {entry.episodes && (
              <span className="rounded-full bg-white/8 px-3 py-1 font-mono text-[10px] text-[#d7e5f8]">
                {entry.episodes} ep
              </span>
            )}
          </div>

          {(entry.genres || []).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {entry.genres.map((g) => (
                <span key={g} className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] text-[#ffd180]">
                  {g}
                </span>
              ))}
            </div>
          )}

          {entry.synopsis && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#d7e5f8]/85">{entry.synopsis}</p>
          )}
          {entry.studios?.length > 0 && (
            <p className="mt-4 font-mono text-[11px] text-[#d7e5f8]/55">Studio: {entry.studios.join(', ')}</p>
          )}
          {entry.url && (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#ff8e6e] transition-colors hover:text-[#ffd180]"
            >
              View on AniList
            </a>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function AnimeUniverse() {
  const [metaMap, setMetaMap] = useState({})
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('All')
  const [selected, setSelected] = useState(null)

  const requestMetadata = useCallback((title) => {
    fetchAnimeMetadata([title], (fetchedTitle, meta) => {
      setMetaMap((prev) => ({ ...prev, [fetchedTitle]: meta }))
    })
  }, [])

  const pickRandom = () => {
    ambientAudio.playUiClick(690)
    const entry = anime[Math.floor(Math.random() * anime.length)]
    setSelected({ ...entry, ...metaMap[entry.title] })
    if (!metaMap[entry.title]) {
      fetchAnimeMetadata([entry.title], (t, meta) => {
        setMetaMap((prev) => ({ ...prev, [t]: meta }))
        setSelected((cur) => (cur && cur.title === t ? { ...entry, ...meta } : cur))
      })
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return anime.filter((a) => {
      const matchQ = !q || a.title.toLowerCase().includes(q)
      const matchG = genre === 'All' || a.genres.includes(genre)
      return matchQ && matchG
    })
  }, [query, genre])

  return (
    <section id="anime" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
          className="flex flex-wrap items-end justify-between gap-6"
        >
          <div>
            <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">07 · Rooftop Cinema</p>
            <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-5xl">
              Anime <span className="text-[#ffd180]">universe</span>
            </h2>
            <p className="mt-3 max-w-lg text-[#d7e5f8]/80">
              Every series below is one I've watched — {anime.length} titles streamed through the cached AniList API.
            </p>
          </div>
          <button
            type="button"
            onClick={pickRandom}
            className="btn-glow btn-primary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
          >
            <Shuffle size={15} /> Surprise Me
          </button>
        </motion.div>

        {/* Search + tactile genre switches */}
        <div className="dusk-panel mt-9 space-y-3.5 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-md">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#d7e5f8]/50" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title..."
                aria-label="Search anime by title"
                className="w-full rounded-xl border border-white/15 bg-[#0e1729]/85 py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#d7e5f8]/45 outline-none transition-colors focus:border-[#ff7a59]/75"
              />
            </div>
            <span className="font-mono text-[11px] text-[#ffd180]/80">
              {filtered.length} / {anime.length} titles
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', ...animeGenres].map((g) => (
              <button
                key={g}
                onClick={() => {
                  ambientAudio.playUiClick(520)
                  setGenre(g)
                }}
                className={`shrink-0 rounded-full px-3 py-1 font-mono text-[10px] transition-all ${
                  genre === g
                    ? 'bg-[#ff7a59] font-semibold text-[#101829] shadow-[0_0_16px_rgba(255,122,89,0.4)]'
                    : 'border border-white/12 bg-white/[0.04] text-[#d7e5f8]/80 hover:border-[#ffd180]/50 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8">
          {filtered.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#d7e5f8]/60">
              No titles match your search.
            </p>
          ) : (
            <motion.div layout className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              <AnimatePresence mode="popLayout">
                {filtered.map((a) => (
                  <Poster
                    key={a.title}
                    item={a}
                    meta={metaMap[a.title]}
                    onOpen={setSelected}
                    onMetadata={requestMetadata}
                  />
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>

        <p className="mt-8 text-center font-mono text-[10px] tracking-widest text-[#d7e5f8]/45 uppercase">
          Posters &amp; metadata via cached AniList GraphQL API
        </p>
      </div>

      <AnimatePresence>
        {selected && <DetailModal key={selected.title} entry={selected} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </section>
  )
}

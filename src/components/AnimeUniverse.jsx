import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, Star, Clapperboard, Tv, CalendarDays } from 'lucide-react'
import { anime, animeGenres } from '../data/anime.js'
import { fetchAnimeMetadata } from '../data/animeApi.js'

function Poster({ item, meta, onOpen, onMetadata }) {
  const [imageFailed, setImageFailed] = useState(false)
  const cardRef = useRef(null)

  useEffect(() => {
    const card = cardRef.current
    if (!card) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        onMetadata(item.title)
        observer.disconnect()
      }
    }, { rootMargin: '300px' })
    observer.observe(card)
    return () => observer.disconnect()
  }, [item.title, onMetadata])

  return (
    <motion.button
      ref={cardRef}
      layout
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => onOpen({ ...item, ...meta })}
      className="group relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0d0b18] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8b3dff]"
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
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_at_top,#39205b_0%,#170f2e_48%,#0d0b18_100%)] p-3 text-center">
          <span className="font-display text-4xl font-bold tracking-widest text-[#d4b5ff]/75 drop-shadow-[0_0_18px_rgba(178,107,255,0.45)]">
            {item.title.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
          </span>
          <Clapperboard size={18} className="text-[#b26bff]/60" />
        </div>
      )}
      {/* Hover veil */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#050509] via-transparent to-transparent opacity-70" />
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="line-clamp-2 text-xs font-medium leading-snug text-white drop-shadow">{item.title}</p>
        {meta?.score && (
          <p className="mt-1 flex items-center gap-1 text-[10px] text-[#facc15]">
            <Star size={9} fill="currentColor" /> {meta.score}
          </p>
        )}
      </div>
      <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/0 transition-all duration-300 group-hover:ring-[#8b3dff]/60 group-hover:shadow-[0_0_28px_rgba(139,61,255,0.3)]" />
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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${entry.title} details`}
    >
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.96 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="glass glow-border relative grid max-h-[85vh] w-full max-w-2xl gap-6 overflow-y-auto rounded-3xl p-6 sm:grid-cols-[200px_1fr] sm:p-8"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#c9c3e8]/70 transition-colors hover:bg-white/10 hover:text-white"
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
              className="w-full rounded-xl border border-white/10"
            />
          ) : (
            <div className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-3 rounded-xl bg-[radial-gradient(ellipse_at_top,#39205b_0%,#170f2e_48%,#0d0b18_100%)] p-4 text-center">
              <span className="font-display text-4xl font-bold tracking-widest text-[#d4b5ff]/75 drop-shadow-[0_0_18px_rgba(178,107,255,0.45)]">
                {entry.title.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
              </span>
              <Clapperboard size={20} className="text-[#b26bff]/60" />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="font-display pr-8 text-2xl font-bold leading-tight text-white">{entry.title}</h3>

          <div className="mt-3 flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-[#4ade80]/10 px-3 py-1 text-[11px] text-[#4ade80]">
              <Tv size={11} /> {entry.status || 'Watched'}
            </span>
            {entry.score && (
              <span className="flex items-center gap-1.5 rounded-full bg-[#facc15]/10 px-3 py-1 text-[11px] text-[#facc15]">
                <Star size={11} fill="currentColor" /> {entry.score} / 10
              </span>
            )}
            {entry.year && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-[11px] text-[#c9c3e8]">
                <CalendarDays size={11} /> {entry.year}
              </span>
            )}
            {entry.episodes && (
              <span className="rounded-full bg-white/5 px-3 py-1 text-[11px] text-[#c9c3e8]">
                {entry.episodes} episodes
              </span>
            )}
          </div>

          {(entry.genres || []).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {entry.genres.map((g) => (
                <span key={g} className="rounded-full border border-[#8b3dff]/30 bg-[#8b3dff]/8 px-3 py-1 text-[11px] text-[#c9c3e8]">
                  {g}
                </span>
              ))}
            </div>
          )}

          {entry.synopsis && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#c9c3e8]/85">{entry.synopsis}</p>
          )}

          {entry.studios?.length > 0 && (
            <p className="mt-4 text-xs text-[#c9c3e8]/50">Studio: {entry.studios.join(', ')}</p>
          )}

          {entry.url && (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#b26bff] transition-colors hover:text-white"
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
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
        >
          <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">06 · Anime Universe</p>
          <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
            My <span className="gradient-text">watched collection</span>
          </h2>
          <p className="mt-4 max-w-lg text-[#c9c3e8]/75">
            Every series below is one I've actually watched — {anime.length} titles and counting.
          </p>
        </motion.div>

        {/* Search + genre filter */}
        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#c9c3e8]/50" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title..."
              aria-label="Search anime by title"
              className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#c9c3e8]/45 outline-none transition-colors focus:border-[#8b3dff]/60"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
            {['All', ...animeGenres].map((g) => (
              <button
                key={g}
                onClick={() => setGenre(g)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  genre === g
                    ? 'bg-gradient-to-r from-[#8b3dff] to-[#5a2ee0] text-white shadow-[0_0_14px_rgba(139,61,255,0.35)]'
                    : 'border border-white/10 bg-white/5 text-[#c9c3e8]/75 hover:border-[#8b3dff]/40 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Poster gallery */}
        <div className="mt-8">
          {filtered.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#c9c3e8]/60">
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

        <p className="mt-8 text-center text-[11px] text-[#c9c3e8]/40">
          Posters and metadata from AniList
        </p>
      </div>

      <AnimatePresence>
        {selected && <DetailModal key={selected.title} entry={selected} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </section>
  )
}

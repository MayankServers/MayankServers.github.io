import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Github, ExternalLink, Globe, X, Layers } from 'lucide-react'
import { projects, profile } from '../data/content.js'
import { ambientAudio } from '../utils/ambientAudio.js'
import { usePrefersReducedMotion } from '../hooks/useEnvironment.js'

function ProjectModal({ project, onClose }) {
  useEffect(() => {
    if (!project) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [project, onClose])

  if (!project) return null
  const active = project.status === 'Active'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      data-lenis-prevent
      className="fixed inset-0 z-[105] flex items-center justify-center bg-[#060c18]/84 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`${project.title} project details`}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.96 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        data-lenis-prevent
        className="dusk-panel hud-corners relative max-h-[82vh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-3xl border border-[#00e5ff]/38 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.75),0_0_30px_rgba(0,229,255,0.14)] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#d7e5f8]/70 hover:bg-white/10 hover:text-white"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-[#00e5ff] uppercase">
          <Layers size={13} />
          <span>DEV.LAB // {active ? 'ACTIVE SYSTEM' : 'ARCHIVED SERVICE'}</span>
        </div>

        <h3 className="font-display mt-3 pr-8 text-2xl font-bold text-white sm:text-3xl">{project.title}</h3>
        <p className="mt-4 text-sm leading-relaxed text-[#d7e5f8]/88">{project.description}</p>

        <div className="mt-5 flex flex-wrap gap-2">
          {project.tech.map((t) => (
            <span
              key={t}
              className="rounded-full border border-[#00e5ff]/25 bg-[#00e5ff]/8 px-3 py-1 font-mono text-[11px] text-[#9eeeff]"
            >
              {t}
            </span>
          ))}
        </div>

        {project.domain && (
          <p className="mt-4 flex items-center gap-2 font-mono text-xs text-[#d7e5f8]/65">
            <Globe size={14} className="text-[#ff73e2]" />
            Historical domain: {project.domain}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
          {project.links?.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glow btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
            >
              {l.href.includes('github') ? <Github size={15} /> : <ExternalLink size={15} />}
              {l.label}
            </a>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm text-[#d7e5f8] hover:border-[#00e5ff]/55 hover:text-white"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function HoloProjectCard({ project, index, onOpen, reduced, restAngle = 0 }) {
  const ref = useRef(null)

  const onMouseMove = (e) => {
    if (reduced || window.innerWidth < 768) return
    const card = ref.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const rx = ((y - rect.height / 2) / rect.height) * -8
    const ry = ((x - rect.width / 2) / rect.width) * 8
    card.style.transform = `perspective(1050px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-6px)`
    card.style.setProperty('--mx', `${(x / rect.width) * 100}%`)
    card.style.setProperty('--my', `${(y / rect.height) * 100}%`)
  }
  const onMouseLeave = () => {
    if (!ref.current) return
    const baseTilt = reduced || window.innerWidth < 768 ? 0 : restAngle
    ref.current.style.transform = `perspective(1050px) rotateX(0deg) rotateY(${baseTilt}deg) translateY(0)`
  }

  const active = project.status === 'Active'

  return (
    <motion.article
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      onMouseEnter={() => ambientAudio.playUiClick(480)}
      onClick={() => {
        ambientAudio.playUiClick(660)
        onOpen?.(project)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen?.(project)
        }
      }}
      role="button"
      tabIndex={0}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.72, delay: (index % 3) * 0.08 }}
      style={{
        transform: !reduced && restAngle !== 0 && (typeof window === 'undefined' || window.innerWidth >= 768)
          ? `perspective(1050px) rotateY(${restAngle}deg)`
          : undefined,
      }}
      className="group dusk-panel holo-sweep relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#00e5ff]/25 bg-[#071122]/78 p-6 transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out will-change-transform hover:border-[#00e5ff]/65 hover:bg-[#091830]/86 hover:shadow-[0_24px_64px_rgba(0,229,255,0.16),0_0_24px_rgba(255,32,200,0.10)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff]"
    >
      {/* Subtle holographic scanline texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(0,229,255,0.9) 0px, rgba(0,229,255,0.9) 1px, transparent 1px, transparent 5px)',
        }}
        aria-hidden="true"
      />
      {/* Corner cyan/magenta holographic reticle ticks */}
      <span className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l border-t border-[#00e5ff]/60 transition-colors group-hover:border-[#00e5ff]" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r border-[#ff20c8]/55 transition-colors group-hover:border-[#ff20c8]" aria-hidden="true" />

      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(360px circle at var(--mx,50%) var(--my,50%), rgba(0,229,255,0.14), rgba(255,32,200,0.06) 45%, transparent 72%)',
        }}
      />

      <div className="relative flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-semibold text-white">{project.title}</h3>
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase ${
            active
              ? 'border-[#00e5ff]/40 bg-[#00e5ff]/12 text-[#8ef0ff]'
              : 'border-white/10 bg-white/6 text-[#d7e5f8]/58'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#00e5ff] shadow-[0_0_8px_#00e5ff]' : 'bg-[#d7e5f8]/35'}`} />
          {project.status}
        </span>
      </div>

      <p className="relative mt-3 flex-1 text-sm leading-relaxed text-[#d7e5f8]/84">{project.description}</p>

      <div className="relative mt-4 flex flex-wrap gap-2">
        {project.tech.map((t) => (
          <span
            key={t}
            className="rounded-full border border-[#00e5ff]/18 bg-[#00e5ff]/[0.06] px-3 py-1 font-mono text-[11px] text-[#ffd180]/92"
          >
            {t}
          </span>
        ))}
      </div>

      <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <div className="flex flex-wrap items-center gap-4">
          {project.links?.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 text-sm font-medium text-[#ff8e6e] transition-colors hover:text-[#ffd180]"
            >
              {l.href.includes('github') ? <Github size={15} /> : <ExternalLink size={15} />}
              {l.label}
            </a>
          ))}
          {project.domain && (
            <span className="flex items-center gap-1.5 font-mono text-xs text-[#d7e5f8]/55">
              <Globe size={14} />
              {project.domain}
            </span>
          )}
        </div>
        <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#7ceeff]/70 uppercase opacity-0 transition-opacity group-hover:opacity-100">
          Inspect →
        </span>
      </div>
    </motion.article>
  )
}

export default function Projects() {
  const reduced = usePrefersReducedMotion()
  const [selected, setSelected] = useState(null)
  const activeProjects = projects.filter((p) => p.status === 'Active')
  const past = projects.filter((p) => p.status !== 'Active')

  return (
    <section id="projects" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
          className="flex flex-wrap items-end justify-between gap-6"
        >
          <div>
            <p className="font-mono text-xs tracking-[0.28em] text-[#00e5ff] uppercase">04 · Projects Lab</p>
            <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-5xl">
              Things I've <span className="text-[#ff8e6e]">built</span>
            </h2>
          </div>
          <a
            href={profile.github}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
          >
            <Github size={16} />
            View All Projects
          </a>
        </motion.div>

        {/* Active floating holographic project cards subtly angled toward the rooftop vanishing point */}
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {activeProjects.map((p, i) => (
            <HoloProjectCard
              key={p.title}
              project={p}
              index={i}
              reduced={reduced}
              restAngle={i % 2 === 0 ? 1.8 : -1.8}
              onOpen={setSelected}
            />
          ))}
        </div>

        {/* Featured spotlight */}
        {(() => {
          const featured = activeProjects.find((p) => p.title.includes('SSL')) || activeProjects[0]
          return featured ? (
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.85 }}
              onClick={() => setSelected(featured)}
              className="dusk-panel hud-corners glow-border holo-sweep ambient-glint relative mt-6 cursor-pointer overflow-hidden rounded-3xl border border-[#00e5ff]/28 p-8 transition-colors hover:border-[#00e5ff]/55 md:p-10"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{
                  background:
                    'radial-gradient(ellipse 55% 75% at 88% 20%, rgba(255,32,200,0.12), transparent 60%), radial-gradient(ellipse 45% 60% at 10% 90%, rgba(0,229,255,0.12), transparent 60%)',
                }}
                aria-hidden="true"
              />
              <div className="relative flex flex-wrap items-center justify-between gap-6">
                <div className="max-w-lg">
                  <p className="font-mono text-[11px] tracking-[0.26em] text-[#ffd180] uppercase">Featured System</p>
                  <h3 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
                    {featured.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#d7e5f8]/85">{featured.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {featured.tech.map((t) => (
                      <span key={t} className="rounded-full border border-[#00e5ff]/20 bg-[#00e5ff]/[0.06] px-3 py-1 font-mono text-[11px] text-[#ffd180]/92">
                        {t}
                      </span>
                    ))}
                  </div>
                  <a
                    href={featured.links?.[0]?.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="btn-glow btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
                  >
                    {featured.links?.[0]?.href.includes('github') ? <Github size={15} /> : <ExternalLink size={15} />}
                    {featured.links?.[0]?.label}
                  </a>
                </div>
                <div className="hidden md:block" aria-hidden="true">
                  <div className="relative flex h-36 w-36 items-center justify-center">
                    <span className="absolute inset-0 rounded-full border border-[#ff20c8]/30" />
                    <span className="absolute inset-3 rounded-full border border-[#00e5ff]/30" />
                    <span
                      className="absolute inset-0 rounded-full border-t-2 border-[#ffd180]/80"
                      style={{ animation: 'orbit-spin 7s linear infinite' }}
                    />
                    <span className="font-display text-xl font-bold tracking-widest text-[#ffd180]">
                      {featured.title.includes('SSL') ? 'SSL' : 'DNS'}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null
        })()}

        <h3 className="font-mono mt-14 mb-5 text-xs tracking-[0.24em] text-[#d7e5f8]/55 uppercase">
          Previous Projects
        </h3>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {past.map((p, i) => (
            <HoloProjectCard key={p.title} project={p} index={i} reduced={reduced} restAngle={0} onOpen={setSelected} />
          ))}
        </div>
      </div>

      <AnimatePresence>
        {selected && <ProjectModal project={selected} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </section>
  )
}

import { useRef } from 'react'
import { motion } from 'framer-motion'
import { Github, ExternalLink, Globe } from 'lucide-react'
import { projects, profile } from '../data/content.js'
import { ambientAudio } from '../utils/ambientAudio.js'

function TiltCard({ project, index }) {
  const ref = useRef(null)

  const onMouseMove = (e) => {
    const card = ref.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const rx = ((y - rect.height / 2) / rect.height) * -7
    const ry = ((x - rect.width / 2) / rect.width) * 7
    card.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`
    card.style.setProperty('--mx', `${(x / rect.width) * 100}%`)
    card.style.setProperty('--my', `${(y / rect.height) * 100}%`)
  }
  const onMouseLeave = () => {
    if (ref.current) ref.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)'
  }

  const active = project.status === 'Active'

  return (
    <motion.article
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      onMouseEnter={() => ambientAudio.playUiClick(480)}
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.75, delay: (index % 3) * 0.1 }}
      className="group dusk-panel glow-border holo-sweep relative flex flex-col overflow-hidden rounded-2xl p-6 transition-[transform,box-shadow] duration-300 ease-out will-change-transform hover:shadow-[0_24px_60px_rgba(255,122,89,0.16)]"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(360px circle at var(--mx,50%) var(--my,50%), rgba(255,209,128,0.12), transparent 65%)',
        }}
      />

      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-semibold text-white">{project.title}</h3>
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-medium uppercase ${
            active
              ? 'bg-[#67d5ff]/14 text-[#67d5ff]'
              : 'bg-white/6 text-[#d7e5f8]/55'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#67d5ff]' : 'bg-[#d7e5f8]/35'}`} />
          {project.status}
        </span>
      </div>

      <p className="mt-3 flex-1 text-sm leading-relaxed text-[#d7e5f8]/82">{project.description}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {project.tech.map((t) => (
          <span
            key={t}
            className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-[#ffd180]/90"
          >
            {t}
          </span>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/10 pt-4">
        {project.links?.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm font-medium text-[#ff8e6e] transition-colors hover:text-[#ffd180]"
          >
            {l.href.includes('github') ? <Github size={15} /> : <ExternalLink size={15} />}
            {l.label}
          </a>
        ))}
        {project.domain && (
          <span className="flex items-center gap-1.5 font-mono text-xs text-[#d7e5f8]/50">
            <Globe size={14} />
            {project.domain}
          </span>
        )}
      </div>
    </motion.article>
  )
}

export default function Projects() {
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
            <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">04 · Projects Lab</p>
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

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {activeProjects.map((p, i) => (
            <TiltCard key={p.title} project={p} index={i} />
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
              className="dusk-panel hud-corners glow-border holo-sweep ambient-glint relative mt-6 overflow-hidden rounded-3xl p-8 md:p-10"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{
                  background:
                    'radial-gradient(ellipse 55% 75% at 88% 20%, rgba(255,122,89,0.16), transparent 60%), radial-gradient(ellipse 45% 60% at 10% 90%, rgba(103,213,255,0.12), transparent 60%)',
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
                      <span key={t} className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-[#ffd180]/90">
                        {t}
                      </span>
                    ))}
                  </div>
                  <a
                    href={featured.links?.[0]?.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glow btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
                  >
                    {featured.links?.[0]?.href.includes('github') ? <Github size={15} /> : <ExternalLink size={15} />}
                    {featured.links?.[0]?.label}
                  </a>
                </div>
                <div className="hidden md:block" aria-hidden="true">
                  <div className="relative flex h-36 w-36 items-center justify-center">
                    <span className="absolute inset-0 rounded-full border border-[#ff7a59]/25" />
                    <span className="absolute inset-3 rounded-full border border-[#67d5ff]/25" />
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
            <TiltCard key={p.title} project={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}

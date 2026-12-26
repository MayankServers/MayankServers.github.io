import { useRef } from 'react'
import { motion } from 'framer-motion'
import { Github, ExternalLink, Globe } from 'lucide-react'
import { projects, profile } from '../data/content.js'

function TiltCard({ project, index }) {
  const ref = useRef(null)

  const onMouseMove = (e) => {
    const card = ref.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const rx = ((y - rect.height / 2) / rect.height) * -8
    const ry = ((x - rect.width / 2) / rect.width) * 8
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
      initial={{ opacity: 0, y: 44 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, delay: (index % 3) * 0.12 }}
      className="group glass glow-border relative flex flex-col overflow-hidden rounded-2xl p-6 transition-[transform,box-shadow] duration-300 ease-out will-change-transform hover:shadow-[0_20px_60px_rgba(139,61,255,0.25)]"
    >
      {/* Mouse-follow glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(400px circle at var(--mx,50%) var(--my,50%), rgba(139,61,255,0.12), transparent 65%)',
        }}
      />

      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-semibold text-white">{project.title}</h3>
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
            active
              ? 'bg-[#4ade80]/10 text-[#4ade80] shadow-[0_0_12px_rgba(74,222,128,0.25)]'
              : 'bg-white/5 text-[#c9c3e8]/60'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#4ade80]' : 'bg-[#c9c3e8]/40'}`} />
          {project.status}
        </span>
      </div>

      <p className="mt-3 flex-1 text-sm leading-relaxed text-[#c9c3e8]/85">{project.description}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {project.tech.map((t) => (
          <span
            key={t}
            className="rounded-full border border-[#8b3dff]/30 bg-[#8b3dff]/8 px-3 py-1 text-xs text-[#c9c3e8]"
          >
            {t}
          </span>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/8 pt-4">
        {project.links?.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm font-medium text-[#b26bff] transition-all hover:text-white hover:drop-shadow-[0_0_8px_rgba(139,61,255,0.6)]"
          >
            {l.href.includes('github') ? <Github size={15} /> : <ExternalLink size={15} />}
            {l.label}
          </a>
        ))}
        {project.domain && (
          <span className="flex items-center gap-1.5 text-sm text-[#c9c3e8]/50">
            <Globe size={15} />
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
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
          className="flex flex-wrap items-end justify-between gap-6"
        >
          <div>
            <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">02 · Projects</p>
            <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
              Things I've <span className="gradient-text">built</span>
            </h2>
          </div>
          <a
            href={`https://github.com/${profile.githubStatsUser}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm text-white"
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

        <motion.h3
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="font-display mt-16 mb-6 text-lg tracking-widest text-[#c9c3e8]/60 uppercase"
        >
          Previous Projects
        </motion.h3>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {past.map((p, i) => (
            <TiltCard key={p.title} project={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}

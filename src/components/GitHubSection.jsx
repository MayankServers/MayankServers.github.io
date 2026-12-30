import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Github, Star, Users, GitFork, BookOpen, ArrowUpRight,
  CalendarClock, AlertTriangle, RefreshCw, Flame,
} from 'lucide-react'
import { fetchGitHubData, buildActivityHeatmap } from '../data/github.js'
import { profile } from '../data/content.js'

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
}

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso)) / 1000)
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 2592000) return `${Math.floor(s / 86400)}d ago`
  return `${Math.floor(s / 2592000)}mo ago`
}

function StatPanel({ icon: Icon, label, value, accent }) {
  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      whileHover={{ y: -7, rotateX: 4, rotateY: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      style={{ transformPerspective: 900, transformStyle: 'preserve-3d' }}
      className="glass glow-border relative flex items-center gap-4 overflow-hidden rounded-2xl p-5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]"
    >
      <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl" style={{ background: accent }} />
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
        style={{ background: `${accent}1f`, color: accent }}
      >
        <Icon size={20} style={{ transform: 'translateZ(22px)' }} />
      </span>
      <div className="min-w-0" style={{ transform: 'translateZ(14px)' }}>
        <p className="font-display text-2xl font-bold text-white">{value}</p>
        <p className="text-xs tracking-wide text-[#c9c3e8]/65">{label}</p>
      </div>
    </motion.div>
  )
}

function Heatmap({ repos }) {
  const { weeks, days, max } = buildActivityHeatmap(repos)
  const level = (v) => {
    if (v === 0) return 'rgba(255,255,255,0.05)'
    const r = v / max
    if (r > 0.66) return 'rgba(139,61,255,0.95)'
    if (r > 0.33) return 'rgba(139,61,255,0.6)'
    return 'rgba(139,61,255,0.3)'
  }
  return (
    <div className="glass glow-border min-w-0 rounded-2xl p-6">
      <div className="mb-4 flex items-center gap-2 text-sm text-[#c9c3e8]/80">
        <CalendarClock size={15} className="text-[#b26bff]" />
        Repository update activity
        <span className="ml-auto text-xs text-[#c9c3e8]/50">last 6 months</span>
      </div>
      <div className="flex gap-[3px] overflow-x-auto pb-1" style={{ flexDirection: 'column' }}>
        <div className="flex gap-[3px]">
          {Array.from({ length: weeks }, (_, wk) => (
            <div key={wk} className="flex flex-col gap-[3px]">
              {Array.from({ length: 7 }, (_, day) => {
                const v = days[wk * 7 + day] || 0
                return (
                  <div
                    key={day}
                    className="h-[11px] w-[11px] shrink-0 rounded-[2px]"
                    style={{ background: level(v) }}
                    title={v ? `${v} repositor${v > 1 ? 'ies' : 'y'} updated` : 'No activity'}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-[#c9c3e8]/50">
        Less
        {['rgba(255,255,255,0.05)', 'rgba(139,61,255,0.3)', 'rgba(139,61,255,0.6)', 'rgba(139,61,255,0.95)'].map((c) => (
          <span key={c} className="h-[10px] w-[10px] rounded-[2px]" style={{ background: c }} />
        ))}
        More
        <span className="ml-auto">live from GitHub API</span>
      </div>
    </div>
  )
}

function LanguageBar({ languages, sampled }) {
  if (!languages.length) {
    return (
      <div className="glass glow-border rounded-2xl p-6 text-sm text-[#c9c3e8]/60">
        Language breakdown isn't available right now.
      </div>
    )
  }
  let acc = 0
  return (
    <div className="glass glow-border rounded-2xl p-6">
      <div className="mb-4 flex items-center gap-2 text-sm text-[#c9c3e8]/80">
        <Flame size={15} className="text-[#24a8ff]" />
        Most-used languages
      </div>
      {/* Stacked distribution bar */}
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/5">
        {languages.map((l) => {
          const style = {
            width: `${l.pct}%`,
            background: `linear-gradient(90deg, ${l.color}, ${l.color}bb)`,
          }
          acc += l.pct
          return <span key={l.name} style={style} className="h-full" title={`${l.name} — ${l.pct.toFixed(1)}%`} />
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {languages.map((l) => (
          <span key={l.name} className="flex items-center gap-2 text-xs text-[#c9c3e8]/80">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color, boxShadow: `0 0 8px ${l.color}66` }} />
            {l.name}
            <span className="text-[#c9c3e8]/45">{l.pct.toFixed(0)}%</span>
          </span>
        ))}
      </div>
      {sampled && (
        <p className="mt-3 text-[11px] text-[#c9c3e8]/40">
          Sampled across recently updated repositories
        </p>
      )}
    </div>
  )
}

export default function GitHubSection() {
  const [data, setData] = useState(null)
  const [state, setState] = useState('loading') // loading | ready | error

  const load = () => {
    setState('loading')
    fetchGitHubData()
      .then((d) => {
        setData(d)
        setState('ready')
      })
      .catch((e) => {
        console.warn('GitHub data unavailable:', e.message)
        setState('error')
      })
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <section id="github" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
          className="flex flex-wrap items-end justify-between gap-6"
        >
          <div>
            <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">05 · GitHub</p>
            <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
              Developer <span className="gradient-text">command center</span>
            </h2>
          </div>
          {data && (
            <a
              href={data.user.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm text-white"
            >
              <Github size={16} />
              @{data.user.login}
            </a>
          )}
        </motion.div>

        <div className="mt-10 grid gap-4 lg:grid-cols-2">
          <div className="glass glow-border overflow-hidden rounded-2xl p-3 sm:p-4">
            <img
              src="https://stats-omega-ten.vercel.app/api?username=LightHostingFree&theme=dark&hide_border=true&include_all_commits=true&count_private=true&bg_color=1e293b&title_color=8b5cf6&text_color=e2e8f0&icon_color=3b82f6"
              alt="GitHub contribution and repository statistics"
              loading="lazy"
              decoding="async"
              className="h-auto w-full rounded-xl"
            />
          </div>
          <div className="glass glow-border overflow-hidden rounded-2xl p-3 sm:p-4">
            <img
              src="https://stats-omega-ten.vercel.app/api/top-langs/?username=LightHostingFree&theme=dark&hide_border=true&layout=compact&bg_color=1e293b&title_color=8b5cf6&text_color=e2e8f0"
              alt="Most-used GitHub programming languages"
              loading="lazy"
              decoding="async"
              className="h-auto w-full rounded-xl"
            />
          </div>
        </div>

        {/* Loading */}
        {state === 'loading' && (
          <div className="mt-14 grid gap-4 md:grid-cols-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="glass h-24 animate-pulse rounded-2xl" />
            ))}
          </div>
        )}

        {/* Unavailable / rate limited */}
        {state === 'error' && (
          <div className="glass glow-border mt-14 flex flex-col items-center gap-4 rounded-2xl p-10 text-center">
            <AlertTriangle size={28} className="text-[#facc15]" />
            <p className="text-[#c9c3e8]">
              Live GitHub statistics are unavailable right now — the public API may be rate limited.
            </p>
            <button
              onClick={load}
              className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm text-white"
            >
              <RefreshCw size={15} />
              Try again
            </button>
            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-[#b26bff] hover:text-white"
            >
              <Github size={15} />
              Visit github.com/{profile.githubStatsUser} directly
            </a>
          </div>
        )}

        {state === 'ready' && data && (
          <>
            {/* Profile strip + stats */}
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <motion.div variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} className="glass glow-border flex items-center gap-4 rounded-2xl p-5 sm:col-span-2 lg:col-span-1">
                <img
                  src={data.user.avatarUrl}
                  alt={`${data.user.login} avatar`}
                  loading="lazy"
                  className="h-14 w-14 rounded-full ring-2 ring-[#8b3dff]/50"
                />
                <div>
                  <p className="font-display font-semibold text-white">{data.user.name || data.user.login}</p>
                  <a href={data.user.htmlUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-[#b26bff] hover:text-white">
                    @{data.user.login} <ArrowUpRight size={11} />
                  </a>
                  <p className="mt-1 text-[11px] text-[#c9c3e8]/50">
                    Since {new Date(data.user.createdAt).getFullYear()}
                  </p>
                </div>
              </motion.div>
              <StatPanel icon={BookOpen} label="Public repositories" value={data.user.publicRepos} accent="#8b3dff" />
              <StatPanel icon={Star} label="Total stars earned" value={data.totalStars} accent="#facc15" />
              <StatPanel icon={GitFork} label="Total forks" value={data.totalForks} accent="#4ade80" />
              <StatPanel icon={Users} label="Followers" value={`${data.user.followers} · ${data.user.following} following`} accent="#24a8ff" />
            </div>

            <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-5">
              <div className="min-w-0 lg:col-span-3">
                <Heatmap repos={data.repos} />
              </div>
              <div className="min-w-0 lg:col-span-2">
                <LanguageBar languages={data.languages} sampled={data.languagesSampled} />
              </div>
            </div>

            {/* Repos */}
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.repos.slice(0, 6).map((r, i) => (
                <motion.a
                  key={r.name}
                  href={r.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: (i % 3) * 0.1 }}
                  className="group glass glow-border flex flex-col rounded-2xl p-5 transition-all hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(139,61,255,0.2)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display truncate font-semibold text-white group-hover:text-[#b26bff]">
                      {r.name}
                    </p>
                    <ArrowUpRight size={15} className="shrink-0 text-[#c9c3e8]/40 transition-colors group-hover:text-[#b26bff]" />
                  </div>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-[#c9c3e8]/75">
                    {r.description || 'No description provided.'}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-[11px] text-[#c9c3e8]/55">
                    {r.language && (
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#8b3dff]" />
                        {r.language}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Star size={11} /> {r.stars}
                    </span>
                    <span className="flex items-center gap-1">
                      <GitFork size={11} /> {r.forks}
                    </span>
                    <span className="ml-auto">{timeAgo(r.updatedAt)}</span>
                  </div>
                </motion.a>
              ))}
            </div>

            <p className="mt-8 text-center text-xs text-[#c9c3e8]/45">
              Live data from the public GitHub API · refreshed automatically every 30 minutes
            </p>
          </>
        )}
      </div>
    </section>
  )
}

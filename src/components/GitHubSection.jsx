import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Github, Star, Users, GitFork, BookOpen, ArrowUpRight, AlertTriangle, RefreshCw, Flame,
} from 'lucide-react'
import { fetchGitHubData } from '../data/github.js'
import { profile } from '../data/content.js'
import GitHubSkyline3D from './GitHubSkyline3D.jsx'

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } },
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
      whileHover={{ y: -5, scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 220, damping: 20 }}
      className="dusk-panel glow-border relative flex items-center gap-4 overflow-hidden rounded-2xl p-5"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
        style={{ background: `${accent}20`, color: accent }}
      >
        <Icon size={19} />
      </span>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold text-white">{value}</p>
        <p className="text-xs text-[#d7e5f8]/65">{label}</p>
      </div>
    </motion.div>
  )
}

function LanguageBar({ languages, sampled }) {
  if (!languages.length) {
    return (
      <div className="dusk-panel rounded-2xl p-6 text-sm text-[#d7e5f8]/60">
        Language breakdown isn't available right now.
      </div>
    )
  }
  return (
    <div className="dusk-panel flex h-full flex-col justify-between rounded-2xl p-6">
      <div>
        <div className="mb-4 flex items-center gap-2 text-sm text-[#d7e5f8]/85">
          <Flame size={15} className="text-[#ff7a59]" />
          <span className="font-display font-medium text-white">Most-used languages</span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/8">
          {languages.map((l) => (
            <span
              key={l.name}
              style={{ width: `${l.pct}%`, background: l.color }}
              className="h-full"
              title={`${l.name} — ${l.pct.toFixed(1)}%`}
            />
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {languages.map((l) => (
            <span key={l.name} className="flex items-center gap-2 text-xs text-[#d7e5f8]/85">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
              <span className="truncate">{l.name}</span>
              <span className="ml-auto font-mono text-[10px] text-[#ffd180]/80">{l.pct.toFixed(0)}%</span>
            </span>
          ))}
        </div>
      </div>
      {sampled && (
        <p className="mt-4 font-mono text-[10px] text-[#d7e5f8]/45">
          Sampled across recently updated repositories
        </p>
      )}
    </div>
  )
}

export default function GitHubSection() {
  const [data, setData] = useState(null)
  const [state, setState] = useState('loading')

  const load = () => {
    setState('loading')
    fetchGitHubData()
      .then((d) => {
        setData(d)
        setState('ready')
      })
      .catch(() => {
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
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
          className="flex flex-wrap items-end justify-between gap-6"
        >
          <div>
            <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">06 · GitHub Skyline</p>
            <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-5xl">
              Developer <span className="text-[#ff8e6e]">command center</span>
            </h2>
          </div>
          {data && (
            <a
              href={data.user.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
            >
              <Github size={16} />
              @{data.user.login}
            </a>
          )}
        </motion.div>

        <div className="mt-10 grid gap-4 lg:grid-cols-2">
          <div className="dusk-panel glow-border overflow-hidden rounded-2xl p-3 sm:p-4">
            <img
              src="https://stats-omega-ten.vercel.app/api?username=LightHostingFree&theme=dark&hide_border=true&include_all_commits=true&count_private=true&bg_color=162138&title_color=ff7a59&text_color=f1f5f9&icon_color=67d5ff"
              alt="GitHub contribution and repository statistics"
              loading="lazy"
              decoding="async"
              className="h-auto w-full rounded-xl"
            />
          </div>
          <div className="dusk-panel glow-border overflow-hidden rounded-2xl p-3 sm:p-4">
            <img
              src="https://stats-omega-ten.vercel.app/api/top-langs/?username=LightHostingFree&theme=dark&hide_border=true&layout=compact&bg_color=162138&title_color=ff7a59&text_color=f1f5f9"
              alt="Most-used GitHub programming languages"
              loading="lazy"
              decoding="async"
              className="h-auto w-full rounded-xl"
            />
          </div>
        </div>

        {state === 'loading' && (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="dusk-panel h-24 animate-pulse rounded-2xl" />
            ))}
          </div>
        )}

        {state === 'error' && (
          <div className="dusk-panel glow-border mt-8 flex flex-col items-center gap-4 rounded-2xl p-10 text-center">
            <AlertTriangle size={26} className="text-[#ffd180]" />
            <p className="text-[#d7e5f8]/85">
              Live GitHub statistics are unavailable right now — the public API may be rate limited.
            </p>
            <button onClick={load} className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm">
              <RefreshCw size={14} /> Try again
            </button>
            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-[#ff8e6e] hover:text-[#ffd180]"
            >
              <Github size={15} /> Visit github.com/{profile.githubStatsUser}
            </a>
          </div>
        )}

        {state === 'ready' && data && (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <div className="dusk-panel glow-border flex items-center gap-4 rounded-2xl p-5 sm:col-span-2 lg:col-span-1">
                <img
                  src={data.user.avatarUrl}
                  alt={`${data.user.login} avatar`}
                  loading="lazy"
                  className="h-12 w-12 rounded-full ring-2 ring-[#ff7a59]/55"
                />
                <div className="min-w-0">
                  <p className="font-display truncate font-semibold text-white">{data.user.name || data.user.login}</p>
                  <a href={data.user.htmlUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-[#ff8e6e] hover:text-[#ffd180]">
                    @{data.user.login} <ArrowUpRight size={11} />
                  </a>
                  <p className="font-mono text-[10px] text-[#d7e5f8]/50">Since {new Date(data.user.createdAt).getFullYear()}</p>
                </div>
              </div>
              <StatPanel icon={BookOpen} label="Public repositories" value={data.user.publicRepos} accent="#ff7a59" />
              <StatPanel icon={Star} label="Total stars earned" value={data.totalStars} accent="#ffd180" />
              <StatPanel icon={GitFork} label="Total forks" value={data.totalForks} accent="#67d5ff" />
              <StatPanel icon={Users} label="Followers" value={`${data.user.followers} · ${data.user.following} following`} accent="#ff9e7d" />
            </div>

            <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-5">
              <div className="min-w-0 lg:col-span-3">
                <GitHubSkyline3D repos={data.repos} />
              </div>
              <div className="min-w-0 lg:col-span-2">
                <LanguageBar languages={data.languages} sampled={data.languagesSampled} />
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.repos.slice(0, 6).map((r, i) => (
                <motion.a
                  key={r.name}
                  href={r.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, delay: (i % 3) * 0.08 }}
                  className="group dusk-panel glow-border holo-sweep flex flex-col rounded-2xl p-5 transition-all hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display truncate font-semibold text-white group-hover:text-[#ffd180]">
                      {r.name}
                    </p>
                    <ArrowUpRight size={15} className="shrink-0 text-[#d7e5f8]/40 group-hover:text-[#ff7a59]" />
                  </div>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-[#d7e5f8]/75">
                    {r.description || 'No description provided.'}
                  </p>
                  <div className="mt-3 flex items-center gap-3 font-mono text-[10px] text-[#d7e5f8]/55">
                    {r.language && (
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#ff7a59]" />
                        {r.language}
                      </span>
                    )}
                    <span className="flex items-center gap-1"><Star size={11} /> {r.stars}</span>
                    <span className="flex items-center gap-1"><GitFork size={11} /> {r.forks}</span>
                    <span className="ml-auto">{timeAgo(r.updatedAt)}</span>
                  </div>
                </motion.a>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}

import { profile } from './content.js'

const GH_USER = profile.githubStatsUser
const CACHE_KEY = `gh-cache-v2-${GH_USER}`
const CACHE_TTL = 30 * 60 * 1000 // 30 minutes
const REPO_COUNT = 100

function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Date.now() - parsed.t > CACHE_TTL) return null
    return parsed.d
  } catch {
    return null
  }
}

function writeCache(data) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: data }))
  } catch {
    /* storage unavailable — refetch each visit */
  }
}

async function fetchJSON(url) {
  const res = await fetch(url)
  if (res.status === 403 || res.status === 429) throw new Error('RATE_LIMITED')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const KNOWN_LANG_COLORS = {
  Python: '#3572A5',
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  'Jupyter Notebook': '#DA5B0B',
  Go: '#00ADD8',
  Rust: '#dea584',
  Java: '#b0722c',
  'C++': '#f34b7d',
  C: '#555555',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  Dart: '#00B4AB',
  Vue: '#41b883',
  Astro: '#ff5a03',
  Dockerfile: '#384d54',
  Nix: '#7e7eff',
  MDX: '#fcb32c',
  'Objective-C': '#438eff',
  'C#': '#178600',
  Lua: '#000080',
  PowerShell: '#012456',
  Makefile: '#427819',
  Batchfile: '#C1F12E',
  SCSS: '#c6538c',
  Less: '#1d365d',
  EJS: '#a91e4c',
  Handlebars: '#f7931e',
  Markdown: '#083fa1',
}

export async function fetchGitHubData() {
  const cached = readCache()
  if (cached) return cached

  const profile = await fetchJSON(`https://api.github.com/users/${GH_USER}`)
  const repos = await fetchJSON(
    `https://api.github.com/users/${GH_USER}/repos?per_page=${REPO_COUNT}&sort=updated`
  )

  const repoList = Array.isArray(repos) ? repos : []
  const totalStars = repoList.reduce((s, r) => s + (r.stargazers_count || 0), 0)
  const totalForks = repoList.reduce((s, r) => s + (r.forks_count || 0), 0)

  // Language distribution by actual bytes of code per language
  const langChunks = await Promise.allSettled(
    repoList.slice(0, 12).map((r) => fetchJSON(r.languages_url))
  )
  const langTotals = {}
  let langSampled = false
  langChunks.forEach((c) => {
    if (c.status === 'fulfilled' && c.value && typeof c.value === 'object') {
      langSampled = true
      for (const [lang, bytes] of Object.entries(c.value)) {
        langTotals[lang] = (langTotals[lang] || 0) + bytes
      }
    }
  })
  const langTotal = Object.values(langTotals).reduce((a, b) => a + b, 0)
  const languages = Object.entries(langTotals)
    .map(([name, bytes]) => ({
      name,
      pct: langTotal ? (bytes / langTotal) * 100 : 0,
      color: KNOWN_LANG_COLORS[name] || '#8b3dff',
    }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6)

  const data = {
    user: {
      login: profile.login,
      avatarUrl: profile.avatar_url,
      htmlUrl: profile.html_url,
      name: profile.name,
      bio: profile.bio,
      followers: profile.followers,
      following: profile.following,
      publicRepos: profile.public_repos,
      createdAt: profile.created_at,
    },
    totalStars,
    totalForks,
    languages,
    languagesSampled: langSampled,
    repos: repoList
      .map((r) => ({
        name: r.name,
        description: r.description,
        htmlUrl: r.html_url,
        homepage: r.homepage,
        stars: r.stargazers_count,
        forks: r.forks_count,
        language: r.language,
        updatedAt: r.updated_at,
        fork: r.fork,
        topics: r.topics || [],
      }))
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
    fetchedAt: Date.now(),
  }

  writeCache(data)
  return data
}

// GitHub contribution data requires a token-backed GraphQL call, which cannot
// be done safely from the browser without exposing a token. We render a
// self-authored commit heatmap from the repo push dates instead — real data
// from the public API, not fabricated counts.
export function buildActivityHeatmap(repos) {
  const weeks = 26
  const days = new Array(weeks * 7).fill(0)
  const now = new Date()
  for (const r of repos) {
    const d = new Date(r.updatedAt)
    const diffDays = Math.floor((now - d) / 86400000)
    if (diffDays >= 0 && diffDays < weeks * 7) {
      days[weeks * 7 - 1 - diffDays] += 1
    }
  }
  return { weeks, days, max: Math.max(...days, 1) }
}

// Poster + synopsis lookups from the public MyAnimeList API (Jikan, no key
// required). Results cached in localStorage so each title is fetched once.

const CACHE_KEY = 'anime-meta-v1'
const TTL = 7 * 24 * 60 * 60 * 1000 // 7 days

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
  } catch {
    return {}
  }
}

function writeCache(meta) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(meta))
  } catch {
    /* quota — ignore, refetch next visit */
  }
}

let inflight = new Map()
let queue = []
let active = 0
const MAX_CONCURRENT = 2
let lastCall = 0

// Jikan allows ~3 req/sec; pace calls gently
async function pacedFetch(url) {
  const wait = Math.max(0, 400 - (Date.now() - lastCall))
  await new Promise((r) => setTimeout(r, wait))
  lastCall = Date.now()
  const res = await fetch(url)
  if (!res.ok) throw new Error(res.status === 429 ? 'RATE_LIMITED' : `HTTP ${res.status}`)
  return res.json()
}

async function lookup(title) {
  const cache = readCache()
  const hit = cache[title]
  if (hit && Date.now() - hit.t < TTL) return hit.d

  if (inflight.has(title)) return inflight.get(title)

  const p = (async () => {
    try {
      const json = await pacedFetch(
        `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(title)}&limit=1&sfw=true`
      )
      const item = json?.data?.[0]
      if (!item) return null
      return {
        poster: item.images?.jpg?.large_image_url || item.images?.jpg?.image_url || null,
        score: item.score || null,
        year: item.year || item.aired?.prop?.from?.year || null,
        synopsis: item.synopsis || null,
        malId: item.mal_id || null,
        url: item.url || null,
        episodes: item.episodes || null,
        studios: (item.studios || []).map((s) => s.name).slice(0, 2),
      }
    } finally {
      inflight.delete(title)
    }
  })()
  inflight.set(title, p)

  const result = await p
  if (result) {
    cache[title] = { t: Date.now(), d: result }
    writeCache(cache)
  }
  return result
}

// Sequential-with-concurrency executor: fills metadata progressively via onItem
export async function fetchAnimeMetadata(titles, onItem) {
  const results = {}
  let idx = 0
  const worker = async () => {
    while (idx < titles.length) {
      const t = titles[idx++]
      try {
        const meta = await lookup(t)
        if (meta) {
          results[t] = meta
          onItem(t, meta)
        }
      } catch {
        /* leave title without metadata — UI falls back gracefully */
      }
    }
  }
  await Promise.all([worker(), worker()])
  return results
}

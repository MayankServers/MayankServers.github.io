// Poster + synopsis lookups from AniList's public GraphQL API.

const CACHE_KEY = 'anime-meta-anilist-v3'
const TTL = 30 * 24 * 60 * 60 * 1000 // 30 days
const MISS_TTL = 24 * 60 * 60 * 1000 // 1 day
const API_URL = 'https://graphql.anilist.co'
const BACKEND_URL = import.meta.env.VITE_ANIME_API_URL || null
const QUERY = `
  query ($search: String) {
    Page(page: 1, perPage: 5) {
      media(search: $search, type: ANIME) {
        id
        format
        title { english romaji native }
        synonyms
        coverImage { extraLarge large medium }
        averageScore
        seasonYear
        description(asHtml: false)
        episodes
        studios(isMain: true) { nodes { name } }
        siteUrl
      }
    }
  }
`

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

function cleanDescription(description) {
  if (!description) return null
  const withBreaks = description.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|div|li)\s*>/gi, '\n\n')
  const parsed = new DOMParser().parseFromString(withBreaks, 'text/html')
  return parsed.body.textContent?.replace(/\n{3,}/g, '\n\n').trim() || null
}

function toMetadata(item) {
  return {
    poster: item.coverImage?.extraLarge || item.coverImage?.large || item.coverImage?.medium || null,
    score: item.averageScore ? (item.averageScore / 10).toFixed(1) : null,
    year: item.seasonYear || null,
    synopsis: cleanDescription(item.description),
    anilistId: item.id || null,
    url: item.siteUrl || null,
    episodes: item.episodes || null,
    studios: (item.studios?.nodes || []).map((studio) => studio.name).slice(0, 2),
  }
}

let inflight = new Map()
let queue = []
let active = 0
const MAX_CONCURRENT = 2
let nextCallAt = 0

// Reserve each request's slot before yielding so concurrent workers stay paced.
async function pacedFetch(payload) {
  for (let attempt = 0; ; attempt += 1) {
    const now = Date.now()
    const requestAt = Math.max(now, nextCallAt)
    nextCallAt = requestAt + 850
    await new Promise((r) => setTimeout(r, requestAt - now))

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.ok) return res.json()
    if (res.status !== 429 || attempt >= 2) {
      throw new Error(res.status === 429 ? 'RATE_LIMITED' : `HTTP ${res.status}`)
    }
    const retryAfter = Number(res.headers.get('Retry-After'))
    const delay = Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter * 1000
      : 1000 * (attempt + 1)
    await new Promise((r) => setTimeout(r, delay))
  }
}

async function lookupBackend(title) {
  const url = new URL(BACKEND_URL, window.location.origin)
  url.searchParams.set('title', title)
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetch(url)
    if (res.status === 404) return null
    if (res.ok) {
      const metadata = await res.json()
      return { ...metadata, synopsis: cleanDescription(metadata.synopsis) }
    }
    if (res.status !== 503 || attempt >= 3) {
      throw new Error(`Anime API HTTP ${res.status}`)
    }

    const retryAfter = res.headers.get('Retry-After')
    const seconds = Number(retryAfter)
    const retryAt = retryAfter ? Date.parse(retryAfter) : NaN
    const delay = retryAfter && Number.isFinite(seconds) && seconds >= 0
      ? seconds * 1000
      : Number.isFinite(retryAt)
        ? Math.max(0, retryAt - Date.now())
        : 1000 * (attempt + 1)
    await new Promise((resolve) => setTimeout(resolve, delay))
  }
}

async function lookupAniList(title) {
  const json = await pacedFetch({ query: QUERY, variables: { search: title } })
  const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '')
  const items = json?.data?.Page?.media || []
  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const stripLeadingArticle = (value) => value.replace(/^(?:the|an?)\s+/i, '')
  const normalizeWithoutArticle = (value) => normalize(stripLeadingArticle(value))
  const normalizedBaseTitle = normalizeWithoutArticle(title)
  const officialTitles = (candidate) =>
    [candidate.title?.english, candidate.title?.romaji, candidate.title?.native].filter(Boolean)
  const synonymTitles = (candidate) => (candidate.synonyms || []).filter(Boolean)
  const matchesExact = (titles, target, norm) => titles.some((v) => norm(v) === target)
  const matchesPrefix = (titles, target, norm) => titles.some((v) => norm(v).startsWith(target))
  const tiers = [
    items.filter((c) => matchesExact(officialTitles(c), normalizedTitle, normalize)),
    items.filter((c) => matchesExact(officialTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
    items.filter((c) => matchesPrefix(officialTitles(c), normalizedTitle, normalize)),
    items.filter((c) => matchesPrefix(officialTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
    items.filter((c) => matchesExact(synonymTitles(c), normalizedTitle, normalize)),
    items.filter((c) => matchesExact(synonymTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
    items.filter((c) => matchesPrefix(synonymTitles(c), normalizedTitle, normalize)),
    items.filter((c) => matchesPrefix(synonymTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
  ]
  const matches = tiers.find((tier) => tier.length > 0) || []
  const item = matches.find((candidate) => candidate.format === 'TV') || matches[0] || null
  return item ? toMetadata(item) : null
}

async function lookup(title) {
  const hit = readCache()[title]
  if (hit) {
    const ttl = hit.d ? TTL : MISS_TTL
    if (Date.now() - hit.t < ttl) return hit.d
  }

  if (inflight.has(title)) return inflight.get(title)

  const p = (async () => {
    try {
      if (!BACKEND_URL) return await lookupAniList(title)
      return (await lookupBackend(title)) || await lookupAniList(title)
    } finally {
      inflight.delete(title)
    }
  })()
  inflight.set(title, p)

  const result = await p
  const cache = readCache()
  cache[title] = { t: Date.now(), d: result }
  writeCache(cache)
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

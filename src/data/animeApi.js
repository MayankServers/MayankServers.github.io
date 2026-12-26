// Poster + synopsis lookups from AniList's public GraphQL API.

const CACHE_KEY = 'anime-meta-anilist-v1'
const TTL = 7 * 24 * 60 * 60 * 1000 // 7 days
const API_URL = 'https://graphql.anilist.co'
const QUERY = `
  query ($search: String) {
    Page(page: 1, perPage: 5) {
      media(search: $search, type: ANIME) {
        id
        title { english romaji native }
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

async function lookup(title) {
  const hit = readCache()[title]
  if (hit && Date.now() - hit.t < TTL) return hit.d

  if (inflight.has(title)) return inflight.get(title)

  const p = (async () => {
    try {
      const json = await pacedFetch({ query: QUERY, variables: { search: title } })
      const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '')
      const items = json?.data?.Page?.media || []
      const item = items.find((candidate) =>
        [candidate.title?.english, candidate.title?.romaji, candidate.title?.native]
          .filter(Boolean)
          .some((candidateTitle) =>
            candidateTitle.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedTitle
          )
      ) || items[0]
      if (!item) return null
      return {
        poster: item.coverImage?.extraLarge || item.coverImage?.large || item.coverImage?.medium || null,
        score: item.averageScore ? (item.averageScore / 10).toFixed(1) : null,
        year: item.seasonYear || null,
        synopsis: item.description || null,
        anilistId: item.id || null,
        url: item.siteUrl || null,
        episodes: item.episodes || null,
        studios: (item.studios?.nodes || []).map((s) => s.name).slice(0, 2),
      }
    } finally {
      inflight.delete(title)
    }
  })()
  inflight.set(title, p)

  const result = await p
  if (result) {
    const cache = readCache()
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

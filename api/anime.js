import { anime } from '../src/data/anime.js'

const API_URL = 'https://graphql.anilist.co'
const CACHE_SECONDS = 30 * 24 * 60 * 60
const MAX_ANILIST_RETRIES = 3
const MAX_INLINE_RETRY_DELAY_MS = 5000
const KV_REST_API_URL = process.env.KV_REST_API_URL
const KV_REST_API_TOKEN = process.env.KV_REST_API_TOKEN
const KV_KEY_PREFIX = 'anime-meta:v1:'
const TITLES = new Set(anime.map((item) => item.title))
const MEDIA_FIELDS = `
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
`
const SEARCH_QUERY = `
  query ($search: String) {
    Page(page: 1, perPage: 5) {
      media(search: $search, type: ANIME) {
        ${MEDIA_FIELDS}
      }
    }
  }
`
const ID_QUERY = `
  query ($id: Int) {
    Page(page: 1, perPage: 1) {
      media(id: $id, type: ANIME) {
        ${MEDIA_FIELDS}
      }
    }
  }
`

function metadata(item) {
  return {
    poster: item.coverImage?.extraLarge || item.coverImage?.large || item.coverImage?.medium || null,
    score: item.averageScore ? (item.averageScore / 10).toFixed(1) : null,
    year: item.seasonYear || null,
    synopsis: item.description || null,
    anilistId: item.id || null,
    url: item.siteUrl || null,
    episodes: item.episodes || null,
    studios: (item.studios?.nodes || []).map((studio) => studio.name).slice(0, 2),
  }
}

async function kvCommand(command) {
  if (!KV_REST_API_URL || !KV_REST_API_TOKEN) {
    if (KV_REST_API_URL || KV_REST_API_TOKEN) {
      throw new Error('Both KV_REST_API_URL and KV_REST_API_TOKEN must be configured')
    }
    return null
  }

  const response = await fetch(KV_REST_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KV_REST_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  })
  if (!response.ok) throw new Error(`Vercel KV returned HTTP ${response.status}`)

  const payload = await response.json()
  if (payload.error) throw new Error('Vercel KV command failed')
  return payload.result
}

function cacheKey(title) {
  return `${KV_KEY_PREFIX}${encodeURIComponent(title.toLowerCase())}`
}

function retryDelay(response, attempt) {
  const retryAfter = response.headers.get('Retry-After')
  const seconds = Number(retryAfter)
  if (retryAfter && Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000
  }

  const retryAt = retryAfter ? Date.parse(retryAfter) : NaN
  if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now())
  return 1000 * (attempt + 1)
}

async function fetchAniList(body) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (response.status !== 429 || attempt >= MAX_ANILIST_RETRIES) return response

    const delay = retryDelay(response, attempt)
    if (delay > MAX_INLINE_RETRY_DELAY_MS) return response
    await new Promise((resolve) => setTimeout(resolve, delay))
  }
}

async function readCachedMetadata(title) {
  try {
    const cached = await kvCommand(['GET', cacheKey(title)])
    if (cached === null) return null

    const value = JSON.parse(cached)
    if (!value || typeof value !== 'object' || !Array.isArray(value.studios)) {
      throw new Error('Invalid metadata in Vercel KV')
    }
    return value
  } catch (error) {
    console.error('Failed to read anime metadata from Vercel KV:', error)
    return null
  }
}

async function writeCachedMetadata(title, value) {
  try {
    await kvCommand([
      'SET',
      cacheKey(title),
      JSON.stringify(value),
      'EX',
      CACHE_SECONDS,
    ])
  } catch (error) {
    console.error('Failed to write anime metadata to Vercel KV:', error)
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Expose-Headers', 'Retry-After')

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const title = req.query?.title
  if (typeof title !== 'string' || !TITLES.has(title)) {
    return res.status(400).json({ error: 'Unknown anime title' })
  }

  const animeEntry = anime.find((item) => item.title === title)

  try {
    const cachedMetadata = await readCachedMetadata(title)
    if (cachedMetadata) {
      res.setHeader(
        'Cache-Control',
        `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS}`
      )
      return res.status(200).json(cachedMetadata)
    }

    const response = await fetchAniList(
      animeEntry.anilistId
        ? { query: ID_QUERY, variables: { id: animeEntry.anilistId } }
        : { query: SEARCH_QUERY, variables: { search: title } }
    )

    if (!response.ok) {
      res.setHeader('Cache-Control', 'no-store')
      const retryAfter = response.headers.get('Retry-After')
        || (response.status === 429 ? '1' : null)
      if (retryAfter) res.setHeader('Retry-After', retryAfter)
      return res.status(response.status === 429 ? 503 : 502).json({ error: 'AniList unavailable' })
    }

    const json = await response.json()
    if (Array.isArray(json?.errors) && json.errors.length > 0 && !Array.isArray(json?.data?.Page?.media)) {
      res.setHeader('Cache-Control', 'no-store')
      return res.status(502).json({ error: 'AniList unavailable' })
    }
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
    const pickBestMatch = (candidates) => {
      const tiers = [
        candidates.filter((c) => matchesExact(officialTitles(c), normalizedTitle, normalize)),
        candidates.filter((c) => matchesExact(officialTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
        candidates.filter((c) => matchesPrefix(officialTitles(c), normalizedTitle, normalize)),
        candidates.filter((c) => matchesPrefix(officialTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
        candidates.filter((c) => matchesExact(synonymTitles(c), normalizedTitle, normalize)),
        candidates.filter((c) => matchesExact(synonymTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
        candidates.filter((c) => matchesPrefix(synonymTitles(c), normalizedTitle, normalize)),
        candidates.filter((c) => matchesPrefix(synonymTitles(c), normalizedBaseTitle, normalizeWithoutArticle)),
      ]
      const matches = tiers.find((tier) => tier.length > 0) || []
      return matches.find((candidate) => candidate.format === 'TV') || matches[0] || null
    }
    const item = animeEntry.anilistId
      ? items.find((candidate) => candidate.id === animeEntry.anilistId)
      : pickBestMatch(items)

    if (!item) {
      res.setHeader('Cache-Control', 'no-store')
      return res.status(404).json({ error: 'Anime not found' })
    }

    const result = metadata(item)
    await writeCachedMetadata(title, result)
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS}`
    )
    return res.status(200).json(result)
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).json({ error: 'AniList unavailable' })
  }
}

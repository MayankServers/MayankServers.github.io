import { anime } from '../src/data/anime.js'

const API_URL = 'https://graphql.anilist.co'
const CACHE_SECONDS = 30 * 24 * 60 * 60
const MISS_CACHE_SECONDS = 24 * 60 * 60
const TITLES = new Set(anime.map((item) => item.title))
const QUERY = `
  query ($search: String, $id: Int) {
    Page(page: 1, perPage: 5) {
      media(search: $search, id: $id, type: ANIME) {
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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')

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
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: QUERY,
        variables: animeEntry.anilistId
          ? { id: animeEntry.anilistId, search: null }
          : { id: null, search: title },
      }),
    })

    if (!response.ok) {
      res.setHeader('Cache-Control', 'no-store')
      const retryAfter = response.headers.get('Retry-After')
      if (retryAfter) res.setHeader('Retry-After', retryAfter)
      return res.status(response.status === 429 ? 503 : 502).json({ error: 'AniList unavailable' })
    }

    const json = await response.json()
    const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '')
    const items = json?.data?.Page?.media || []
    const normalizedVariants = (item) =>
      [item.title?.english, item.title?.romaji, item.title?.native]
        .filter(Boolean)
        .map((candidate) => candidate.toLowerCase().replace(/[^a-z0-9]/g, ''))
    const exactMatch = items.find((item) =>
      normalizedVariants(item).some((candidate) => candidate === normalizedTitle)
    )
    const item = animeEntry.anilistId
      ? items.find((candidate) => candidate.id === animeEntry.anilistId)
      : exactMatch || items.find((candidate) =>
          normalizedVariants(candidate).some((variant) => variant.startsWith(normalizedTitle))
        )

    if (!item) {
      res.setHeader('Cache-Control', `public, s-maxage=${MISS_CACHE_SECONDS}`)
      return res.status(404).json({ error: 'Anime not found' })
    }

    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${MISS_CACHE_SECONDS}`
    )
    return res.status(200).json(metadata(item))
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).json({ error: 'AniList unavailable' })
  }
}

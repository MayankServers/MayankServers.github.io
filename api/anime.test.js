import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { anime } from '../src/data/anime.js'

process.env.KV_REST_API_URL = 'https://kv.example.test'
process.env.KV_REST_API_TOKEN = 'test-token'

const { default: handler } = await import('./anime.js')
const title = 'Naruto'
const redisKey = 'anime-meta:v1:naruto'
const cachedMetadata = {
  poster: 'https://example.test/naruto.jpg',
  score: '8.0',
  year: 2002,
  synopsis: 'A young ninja.',
  anilistId: 20,
  url: 'https://anilist.co/anime/20',
  episodes: 220,
  studios: ['Studio Pierrot'],
}
const anilistResponse = {
  data: {
    Page: {
      media: [{
        id: 20,
        title: { english: title, romaji: title, native: 'ナルト' },
        synonyms: [],
        coverImage: { extraLarge: cachedMetadata.poster },
        averageScore: 80,
        seasonYear: 2002,
        description: 'A young ninja.',
        episodes: 220,
        studios: { nodes: [{ name: 'Studio Pierrot' }] },
        siteUrl: cachedMetadata.url,
      }],
    },
  },
}

let redis = new Map()
let anilistRequests = 0
let anilistBodies = []
let anilistMockResponse = null
let rateLimitResponses = 0
let redisCommands = []
const originalFetch = globalThis.fetch

function jsonResponse(value) {
  return new Response(JSON.stringify(value), {
    headers: { 'Content-Type': 'application/json' },
  })
}

function createResponse() {
  return {
    headers: {},
    statusCode: null,
    body: null,
    setHeader(name, value) {
      this.headers[name] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(value) {
      this.body = value
      return this
    },
  }
}

beforeEach(() => {
  redis = new Map()
  anilistRequests = 0
  anilistBodies = []
  anilistMockResponse = null
  rateLimitResponses = 0
  redisCommands = []
  globalThis.fetch = async (url, options) => {
    if (url === process.env.KV_REST_API_URL) {
      const command = JSON.parse(options.body)
      redisCommands.push(command)
      if (command[0] === 'GET') return jsonResponse({ result: redis.get(command[1]) ?? null })
      if (command[0] === 'SET') {
        redis.set(command[1], command[2])
        return jsonResponse({ result: 'OK' })
      }
      throw new Error(`Unexpected Redis command: ${command[0]}`)
    }

    anilistRequests += 1
    anilistBodies.push(JSON.parse(options.body))
    if (rateLimitResponses > 0) {
      rateLimitResponses -= 1
      return new Response(JSON.stringify({ errors: [{ message: 'Too many requests' }] }), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': '0',
        },
      })
    }
    return jsonResponse(anilistMockResponse ?? anilistResponse)
  }
})

after(() => {
  globalThis.fetch = originalFetch
})

test('serves cached metadata from KV without calling AniList', async () => {
  redis.set(redisKey, JSON.stringify(cachedMetadata))
  const response = createResponse()

  await handler({ method: 'GET', query: { title } }, response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, cachedMetadata)
  assert.equal(anilistRequests, 0)
  assert.match(response.headers['Cache-Control'], /s-maxage=2592000/)
})

test('fetches an AniList cache miss and stores the result in KV', async () => {
  const response = createResponse()

  await handler({ method: 'GET', query: { title } }, response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, cachedMetadata)
  assert.equal(anilistRequests, 1)
  assert.deepEqual(anilistBodies[0].variables, { search: title })
  assert.equal('id' in anilistBodies[0].variables, false)
  assert.doesNotMatch(anilistBodies[0].query, /\$id/)
  assert.deepEqual(JSON.parse(redis.get(redisKey)), cachedMetadata)
  assert.deepEqual(redisCommands.at(-1), [
    'SET',
    redisKey,
    JSON.stringify(cachedMetadata),
    'EX',
    30 * 24 * 60 * 60,
  ])
})

test('looks up entries with anilistId without sending search: null', async () => {
  const entryTitle = 'My Instant Death Ability is So Overpowered'
  const expectedPoster = 'https://example.test/instant-death.jpg'
  anilistMockResponse = {
    data: {
      Page: {
        media: [{
          id: 158028,
          title: { english: 'My Instant Death Ability is Overpowered', romaji: 'Sokushi Cheat', native: '即死チート' },
          coverImage: { extraLarge: expectedPoster },
          averageScore: 62,
          seasonYear: 2024,
          description: 'Yogiri wakes up.',
          episodes: 12,
          studios: { nodes: [{ name: 'Okuruto Noboru' }] },
          siteUrl: 'https://anilist.co/anime/158028',
        }],
      },
    },
  }
  const response = createResponse()

  await handler({ method: 'GET', query: { title: entryTitle } }, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.anilistId, 158028)
  assert.equal(response.body.poster, expectedPoster)
  assert.deepEqual(anilistBodies[0].variables, { id: 158028 })
  assert.equal('search' in anilistBodies[0].variables, false)
  assert.doesNotMatch(anilistBodies[0].query, /\$search/)
})

test('returns 502 instead of 404 when AniList returns GraphQL errors', async () => {
  anilistMockResponse = {
    errors: [{ message: 'Temporary failure' }],
    data: null,
  }
  const response = createResponse()

  await handler({ method: 'GET', query: { title } }, response)

  assert.equal(response.statusCode, 502)
  assert.equal(redis.has(redisKey), false)
})

test('matches AniList synonyms and caches metadata for the catalog title', async () => {
  const aliasTitle = 'Naruto Shippuden'
  const aliasRedisKey = 'anime-meta:v1:naruto%20shippuden'
  const aliasMetadata = {
    ...cachedMetadata,
    anilistId: 1735,
    url: 'https://anilist.co/anime/1735',
  }
  anilistMockResponse = {
    data: {
      Page: {
        media: [{
          ...anilistResponse.data.Page.media[0],
          id: 1735,
          title: {
            english: 'Naruto: Shippuden',
            romaji: 'Naruto: Shippuuden',
            native: 'ナルト 疾風伝',
          },
          synonyms: [aliasTitle],
          siteUrl: aliasMetadata.url,
        }],
      },
    },
  }
  const response = createResponse()

  await handler({ method: 'GET', query: { title: aliasTitle } }, response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, aliasMetadata)
  assert.deepEqual(JSON.parse(redis.get(aliasRedisKey)), aliasMetadata)
  assert.equal(anilistRequests, 1)
})

test('prefers official TV matches over synonym and movie hits', async () => {
  anilistMockResponse = {
    data: {
      Page: {
        media: [
          {
            ...anilistResponse.data.Page.media[0],
            id: 21612,
            format: 'TV_SHORT',
            title: { english: 'Onigiri', romaji: 'Onigiri', native: '鬼斬' },
            synonyms: ['Demon Cutter', 'Demon Slayer'],
          },
          {
            ...anilistResponse.data.Page.media[0],
            id: 112151,
            format: 'MOVIE',
            title: { english: 'Demon Slayer -Kimetsu no Yaiba- The Movie: Mugen Train', romaji: 'Kimetsu no Yaiba: Mugen Ressha-hen', native: '劇場版 鬼滅の刃 無限列車編' },
            synonyms: [],
          },
          {
            ...anilistResponse.data.Page.media[0],
            id: 101922,
            format: 'TV',
            title: { english: 'Demon Slayer: Kimetsu no Yaiba', romaji: 'Kimetsu no Yaiba', native: '鬼滅の刃' },
            synonyms: ['KnY'],
          },
        ],
      },
    },
  }
  const response = createResponse()

  await handler({ method: 'GET', query: { title: 'Demon Slayer' } }, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.anilistId, 101922)
})

test('matches titles when AniList includes a leading article', async () => {
  anilistMockResponse = {
    data: {
      Page: {
        media: [{
          ...anilistResponse.data.Page.media[0],
          id: 153332,
          format: 'TV',
          title: {
            english: 'The Aristocrat’s Otherworldly Adventure: Serving Gods Who Go Too Far',
            romaji: 'Tensei Kizoku no Isekai Boukenroku: Jichou wo Shiranai Kamigami no Shito',
            native: '転生貴族の異世界冒険録',
          },
          synonyms: ['Chronicles of an Aristocrat Reborn in Another World'],
        }],
      },
    },
  }
  const response = createResponse()

  await handler({ method: 'GET', query: { title: "Aristocrat's Otherworldly Adventure" } }, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.anilistId, 153332)
})

test('retries AniList rate limits before caching the requested title', async () => {
  rateLimitResponses = 2
  const response = createResponse()

  await handler({ method: 'GET', query: { title } }, response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, cachedMetadata)
  assert.equal(anilistRequests, 3)
  assert.deepEqual(JSON.parse(redis.get(redisKey)), cachedMetadata)
})

test('returns a retryable response when AniList remains rate limited', async () => {
  rateLimitResponses = 10
  const response = createResponse()

  await handler({ method: 'GET', query: { title } }, response)

  assert.equal(response.statusCode, 503)
  assert.equal(response.headers['Retry-After'], '0')
  assert.equal(response.headers['Access-Control-Expose-Headers'], 'Retry-After')
  assert.equal(redis.has(redisKey), false)
  assert.equal(anilistRequests, 4)
})

test('only accepts anime titles from the catalog', async () => {
  const response = createResponse()
  const unknownTitle = 'Not in catalog'
  assert.equal(anime.some((item) => item.title === unknownTitle), false)

  await handler({ method: 'GET', query: { title: unknownTitle } }, response)

  assert.equal(response.statusCode, 400)
  assert.equal(anilistRequests, 0)
})

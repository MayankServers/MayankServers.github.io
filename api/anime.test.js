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
    return jsonResponse(anilistResponse)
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
  assert.deepEqual(JSON.parse(redis.get(redisKey)), cachedMetadata)
  assert.deepEqual(redisCommands.at(-1), [
    'SET',
    redisKey,
    JSON.stringify(cachedMetadata),
    'EX',
    30 * 24 * 60 * 60,
  ])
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

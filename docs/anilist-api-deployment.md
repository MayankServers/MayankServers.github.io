# AniList API caching

The site remains on GitHub Pages. The optional Vercel function in `api/anime.js`
uses a persistent KV/Redis cache for AniList metadata, with the Vercel CDN
response cache as an additional layer.

1. Import this repository as a Vercel project and deploy it. Vercel serves the
   static Vite site and the `/api/anime` function from the same deployment.
2. Connect a Vercel KV or Upstash Redis database to the project and configure
   `KV_REST_API_URL` and `KV_REST_API_TOKEN` as Vercel environment variables.
   These credentials stay on the API server and must not be added to GitHub
   Pages.
3. In the GitHub repository, add the Actions variable `VITE_ANIME_API_URL` with
   the full function URL, such as `https://<your-vercel-project>.vercel.app/api/anime`.
   The deployment workflow also accepts a secret with that name, but a variable
   is preferred: Vite embeds this URL in the public site, so it is not a secret.
4. Redeploy GitHub Pages. Its build injects this URL into the frontend.

The API checks KV/Redis first. When a requested anime is absent, it fetches from
AniList and stores successful results for 30 days; not-found responses are not
cached. AniList rate limits are retried by the API, and the browser retries a
retryable API response so the requested title can still be cached once AniList
allows it.
The CDN also caches successful responses for 30 days. If KV/Redis is not
configured, persistent caching is disabled. If KV/Redis is temporarily
unavailable, the API still queries AniList and serves the result while logging
cache errors. If the API returns not found, the browser also retries AniList
directly and saves successful results in its local cache. Until
`VITE_ANIME_API_URL` is configured, the site uses AniList directly with its
browser-side cache.

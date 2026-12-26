# AniList API caching

The site remains on GitHub Pages. The optional Vercel function in `api/anime.js`
provides a shared CDN cache for AniList responses, so visitors can reuse cached
metadata instead of each browser querying AniList independently.

1. Import this repository as a Vercel project and deploy it. Vercel serves the
   static Vite site and the `/api/anime` function from the same deployment.
2. In the GitHub repository, add the Actions variable `VITE_ANIME_API_URL` with
   the full function URL, such as `https://<your-vercel-project>.vercel.app/api/anime`.
   The deployment workflow also accepts a secret with that name, but a variable
   is preferred: Vite embeds this URL in the public site, so it is not a secret.
3. Redeploy GitHub Pages. Its build injects this URL into the frontend.

Vercel caches successful lookups for 30 days and misses for one day. AniList
errors are not cached. Until the GitHub Actions variable is configured, the site
continues to use AniList directly with its browser-side cache.

# Project memory

## Product intent & audience

- Personal portfolio site for "Mayank" — a developer, rebuilt as a "cosmic 3D experience" on vite-react.
- Sections: Hero, About, Projects, Skills, Contact, plus navbar/footer.
- Audience: prospective collaborators/employers; also reflects personal interests (anime).

## Brand personality & voice

- Futuristic, cosmic/space-themed, "Beyond the ordinary" tagline.
- Confident and playful; highlights real personal stats (5+ projects, 37+ anime, 2 active projects).

## Visual design & UX direction

- 3D hero (Three.js/WebGL): glowing purple planet, metallic orbit ring, asteroids, starfield, dev character silhouette with glowing visor; mouse parallax.
- Aesthetic: purple/glow gradients, glassmorphism (glass cards, glass navbar with active-section glow), custom cursor, Lenis smooth scrolling, GSAP scroll reveals.
- Projects: 3D tilt cards with cursor-following glow; status badges (active → GitHub/live demo; discontinued → domain shown).
- Skills: interactive 3D orbital system — two rings of glowing tech nodes (Python, JavaScript, HTML, CSS, React, Node.js, Next.js, Cloudflare) around a pulsing core.
- Contact: Formspree form (authenticating service; keep credentials/tokens out of memory), email/GitHub/Discord links, live Discord status indicator.
- Performance/accessibility: lazy-loaded 3D chunks, reduced particle counts on mobile, respects `prefers-reduced-motion`, gradient fallback when WebGL unavailable.
- SEO/error pages/domain config/verification files carried over from old site.

## Decisions, constraints & rationale

- Real content sourced from user's existing portfolio (bio, projects, skills, links) — no placeholders.
- Discontinued projects kept visible with domain references rather than hidden.
- 3D split into lazy chunks for build/performance; final build verified clean, but no browser available to visually confirm — user asked to check preview.

## Open questions & assumptions

- Assume user will visually verify 3D scenes and animations in preview since environment lacks a browser.
- Assumed acceptable that discontinued projects display domains publicly.
- Formspree endpoint and Discord status integration assumed live/valid.
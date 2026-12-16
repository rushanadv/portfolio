# Rushan Advani — Portfolio

Personal portfolio built with Next.js App Router, React Three Fiber, GSAP, Lenis, Howler, and Zustand.

## Commands

```bash
npm install
npm run dev        # local development server on http://localhost:3000
npm run build      # production build
npm run start      # serve production build
npm run typecheck  # TypeScript check (tsc --noEmit)
npm run lint       # ESLint check (--max-warnings=0)
npm run format     # Prettier formatting across workspace
```

## Optional Environment Variables

- `SITE_URL` — Canonical site origin (falls back to `VERCEL_PROJECT_PRODUCTION_URL` or `http://localhost:3000`)
- `GITHUB_TOKEN` — Server-only GitHub token for raising rate limits on server-side contribution/stats fetches (optional; falls back cleanly)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CONTACT_TO_EMAIL` — Server-only email delivery config for `/api/contact`

## Documentation

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the directory map, styling tokens, 3D stage architecture, and accessibility notes.

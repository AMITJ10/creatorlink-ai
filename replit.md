# CreatorLink AI

## Project Overview

Full-stack SaaS application that lets Instagram creators automatically detect keyword comments on posts/reels and send personalized DMs with tracked links. Uses Meta's official Instagram Graph API.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifact: `creator-link`, path `/`)
- **Backend**: Express 5 (artifact: `api-server`, path `/api`)
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Clerk (via `@clerk/express` server-side, `@clerk/react` client-side)
- **AI**: Google Gemini via Replit AI Integrations proxy (`@google/genai`)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec → React Query hooks + Zod schemas)
- **Build**: esbuild (ESM bundle for server)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Project Structure

```
artifacts/
  api-server/          # Express API server (port from $PORT env)
  creator-link/        # React+Vite frontend (port from $PORT env)
  mockup-sandbox/      # Design canvas component preview server
lib/
  api-spec/            # OpenAPI spec (openapi.yaml) + orval config
  api-client-react/    # Generated React Query hooks (from codegen)
  api-zod/             # Generated Zod schemas (from codegen)
  db/                  # Drizzle schema + migrations
scripts/               # Utility scripts
```

## Database Tables

- `users` — synced from Clerk on first sign-in
- `instagram_accounts` — connected via Meta OAuth
- `campaigns` — keyword trigger → DM automation rules
- `comment_events` — webhook-received comment events
- `dm_events` — sent DM log
- `short_links` — auto-generated tracked short links
- `click_events` — click tracking for short links

## API Routes (under `/api`)

- `GET /api/healthz` — health check
- `GET/POST /api/campaigns` — list & create campaigns
- `GET/PUT/DELETE /api/campaigns/:id` — CRUD
- `POST /api/campaigns/:id/toggle` — activate/deactivate
- `GET /api/campaigns/:id/analytics` — per-campaign stats
- `GET/POST/DELETE /api/instagram/accounts` — Meta OAuth account management
- `GET /api/dashboard/stats` — aggregate stats
- `GET /api/dashboard/activity` — recent event feed
- `POST /api/ai/generate-copy` — Gemini AI DM copy generation
- `GET /api/links` — list short links
- `GET/POST /api/subscriptions/current` — billing info
- `GET/POST /api/webhooks/instagram` — Meta webhook verify + receive
- `GET /r/:shortCode` — short link redirect (outside /api)

## Frontend Pages

- `/` — Landing page (public)
- `/sign-in`, `/sign-up` — Clerk auth
- `/dashboard` — Stats overview + recent activity
- `/campaigns` — Campaign list with search + toggle/edit/delete
- `/campaigns/new` — Create campaign with DM preview
- `/campaigns/:id` — Campaign detail with analytics chart
- `/campaigns/:id/edit` — Edit campaign
- `/instagram` — Connect Instagram via Meta OAuth
- `/ai-generator` — Gemini AI DM copy generator
- `/links` — Short link tracker
- `/billing` — Plan comparison + usage bars
- `/settings` — Profile, webhook config, preferences

## Environment Variables (secrets)

- `SESSION_SECRET` — server session secret
- `CLERK_SECRET_KEY` — Clerk server auth
- `CLERK_PUBLISHABLE_KEY` — Clerk server (proxy)
- `VITE_CLERK_PUBLISHABLE_KEY` — Clerk frontend
- `VITE_CLERK_PROXY_URL` — Clerk proxy URL
- `DATABASE_URL` — PostgreSQL connection string
- `AI_INTEGRATIONS_GEMINI_BASE_URL` — Gemini API proxy base URL
- `AI_INTEGRATIONS_GEMINI_API_KEY` — Gemini API proxy key

## Important Notes

- The Clerk proxy middleware in `api-server/src/middlewares/clerkProxyMiddleware.ts` proxies Clerk frontend API requests through the Express server.
- Gemini model in use: `gemini-3-flash-preview` via `@google/genai` SDK with custom `httpOptions.baseUrl`.
- Short link redirect `/r/:shortCode` is mounted outside `/api` in `app.ts`.
- `vite.config.ts` uses `tailwindcss({ optimize: false })` for Clerk prod build compatibility.
- Orval `mode: "single"` generates a single `api.ts` file; `lib/api-zod/src/index.ts` exports only from `./generated/api`.

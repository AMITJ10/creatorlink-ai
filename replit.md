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
- `instagram_accounts` — connected via Meta OAuth; access tokens encrypted with AES-256-CBC using SESSION_SECRET
- `campaigns` — keyword trigger → DM automation rules
- `comment_events` — webhook-received comment events
- `dm_events` — sent DM log (status: pending/sent/failed/permission_error/skipped_duplicate)
- `short_links` — auto-generated tracked short links
- `click_events` — click tracking for short links
- `webhook_logs` — raw Meta webhook payload log for debugging

## API Routes (under `/api`)

- `GET /api/healthz` — health check
- `GET/POST /api/campaigns` — list & create campaigns
- `GET/PUT/DELETE /api/campaigns/:id` — CRUD
- `POST /api/campaigns/:id/toggle` — activate/deactivate
- `GET /api/campaigns/:id/analytics` — real per-campaign stats (from DB events)
- `GET/POST/DELETE /api/instagram/accounts` — Instagram account management (token encrypted)
- `GET /api/dashboard/stats` — real aggregate stats from campaign + dm_events tables
- `GET /api/dashboard/activity` — real event feed from comment_events + dm_events
- `POST /api/ai/generate-copy` — Gemini AI DM copy generation
- `GET /api/links` — list short links
- `GET/POST /api/subscriptions/current` — billing info
- `GET/POST /api/webhooks/instagram` — Meta webhook verify + receive (full real implementation)
- `GET /api/debug/info` — webhook config, env status, required permissions
- `GET /api/debug/events` — recent comment + DM events for current user
- `GET /api/debug/logs` — raw webhook log entries
- `GET /api/auth/meta/start` — Meta OAuth start (placeholder)
- `GET /api/auth/meta/callback` — Meta OAuth callback (placeholder)
- `GET /r/:shortCode` — short link redirect (outside /api)

## Frontend Pages

- `/` — Landing page (public)
- `/sign-in`, `/sign-up` — Clerk auth
- `/dashboard` — Stats overview + real activity feed
- `/campaigns` — Campaign list with search + toggle/edit/delete
- `/campaigns/new` — Create campaign with DM preview
- `/campaigns/:id` — Campaign detail with real analytics chart
- `/campaigns/:id/edit` — Edit campaign
- `/instagram` — Connect Instagram via Meta OAuth
- `/ai-generator` — Gemini AI DM copy generator
- `/links` — Short link tracker
- `/billing` — Plan comparison + usage bars
- `/settings` — Profile, webhook config, preferences
- `/debug` — Developer panel: Meta config, env status, event logs, webhook logs

## Meta Integration Architecture

### Webhook Flow
1. Meta POSTs comment event to `POST /api/webhooks/instagram`
2. Signature verified against `META_APP_SECRET` (HMAC-SHA256)
3. Duplicate check via `comment_events.instagram_comment_id` UNIQUE constraint
4. Campaign matched by `postId` + keyword (whole-word boundary regex, case-insensitive)
5. Access token resolved: per-account (decrypted from DB) → env `META_ACCESS_TOKEN`
6. Public comment reply sent via `POST /{comment-id}/replies`
7. Private DM sent via `POST /{comment-id}/private_replies`
8. Events logged to `comment_events` and `dm_events` tables
9. Raw payload logged to `webhook_logs` for debugging

### Key Files
- `artifacts/api-server/src/lib/meta.ts` — Meta Graph API client
  - `normalizeText(text)` — lowercase + trim
  - `doesKeywordMatch(commentText, keyword)` — whole-word boundary regex
  - `sendInstagramPrivateReply(commentId, message, token)` — private reply
  - `sendInstagramPublicReply(commentId, message, token)` — public reply
  - `sendInstagramDm(recipientId, message, token)` — direct DM via Messaging API
  - `resolveAccessToken(encryptedToken, decryptFn)` — per-account or env fallback
- `artifacts/api-server/src/lib/crypto.ts` — shared AES-256-CBC encrypt/decrypt
- `artifacts/api-server/src/routes/webhooks.ts` — full Meta webhook handler
- `lib/db/src/schema/webhook_logs.ts` — webhook payload log table

### Required Meta Environment Variables
- `META_APP_ID` — from Meta App Dashboard → Settings → Basic
- `META_APP_SECRET` — from Meta App Dashboard → Settings → Basic
- `META_VERIFY_TOKEN` — random string matching what you enter in Meta Webhooks UI
- `META_ACCESS_TOKEN` — Page/User Access Token (MVP mode; full OAuth is scaffolded)
- `META_PAGE_ID` — Facebook Page ID (optional)
- `META_IG_ACCOUNT_ID` — Instagram Professional Account ID (optional)
- `APP_BASE_URL` — public URL of the app (e.g. `https://yourapp.replit.app`)
- `META_GRAPH_API_VERSION` — defaults to `v20.0`

### Meta Webhook Setup
1. Go to developers.facebook.com/apps → your app → Webhooks
2. Subscribe to "instagram" product
3. Set Callback URL: `{APP_BASE_URL}/api/webhooks/instagram`
4. Set Verify Token: value of `META_VERIFY_TOKEN`
5. Subscribe to the "comments" field

## Environment Variables (secrets)

- `SESSION_SECRET` — server session secret (also used as AES-256-CBC key for token encryption)
- `CLERK_SECRET_KEY` — Clerk server auth
- `CLERK_PUBLISHABLE_KEY` — Clerk server (proxy)
- `VITE_CLERK_PUBLISHABLE_KEY` — Clerk frontend
- `VITE_CLERK_PROXY_URL` — Clerk proxy URL
- `DATABASE_URL` — PostgreSQL connection string
- `AI_INTEGRATIONS_GEMINI_BASE_URL` — Gemini API proxy base URL
- `AI_INTEGRATIONS_GEMINI_API_KEY` — Gemini API proxy key
- `META_APP_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_ACCESS_TOKEN` — Meta credentials

## Important Notes

- The Clerk proxy middleware in `api-server/src/middlewares/clerkProxyMiddleware.ts` proxies Clerk frontend API requests through the Express server.
- Gemini model in use: `gemini-3-flash-preview` via `@google/genai` SDK with custom `httpOptions.baseUrl`.
- Short link redirect `/r/:shortCode` is mounted outside `/api` in `app.ts`.
- `vite.config.ts` uses `tailwindcss({ optimize: false })` for Clerk prod build compatibility.
- Orval `mode: "single"` generates a single `api.ts` file; `lib/api-zod/src/index.ts` exports only from `./generated/api`.
- `sendInstagramPrivateReply` takes the **Instagram comment ID** (not recipient user ID). The comment ID comes from `value.id` in the Meta webhook payload.
- Startup env validation logs warnings (not fatal) when Meta vars are missing — the app still boots for dev use.

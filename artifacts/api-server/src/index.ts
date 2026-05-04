import app from "./app";
import { logger } from "./lib/logger";

// ── Port validation ──────────────────────────────────────────────────────────

const rawPort = process.env["PORT"];
if (!rawPort) throw new Error("PORT environment variable is required but was not provided.");
const port = Number(rawPort);
if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT value: "${rawPort}"`);

// ── Meta environment variable checks ────────────────────────────────────────
// These are warnings (not fatal) so the app boots even in dev without Meta creds.

const REQUIRED_META_VARS = [
  "META_APP_ID",
  "META_APP_SECRET",
  "META_VERIFY_TOKEN",
  "META_ACCESS_TOKEN",
] as const;

const META_OPTIONAL = ["META_PAGE_ID", "META_IG_ACCOUNT_ID", "APP_BASE_URL"] as const;

for (const key of REQUIRED_META_VARS) {
  if (!process.env[key]) {
    logger.warn(
      `⚠️  ${key} is not set. Instagram automation will not work without it. See .env.example for setup instructions.`,
    );
  }
}

for (const key of META_OPTIONAL) {
  if (!process.env[key]) {
    logger.info(`ℹ️  ${key} is not set (optional but recommended).`);
  }
}

if (process.env.META_VERIFY_TOKEN) {
  logger.info(
    { webhookPath: "/api/webhooks/instagram" },
    "✅ Meta webhook verification token configured",
  );
}

if (process.env.META_ACCESS_TOKEN) {
  logger.info("✅ Meta access token configured (using env token for MVP mode)");
} else {
  logger.warn(
    "⚠️  META_ACCESS_TOKEN not set — DMs will be stored as 'permission_error'. " +
    "Add the token or complete OAuth to enable actual DM sending.",
  );
}

// ── Start server ─────────────────────────────────────────────────────────────

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
});

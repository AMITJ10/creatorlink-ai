import { Router } from "express";
import { logger } from "../lib/logger";

/**
 * Meta OAuth placeholder routes.
 *
 * These are scaffolded for future use. Currently the app uses the
 * META_ACCESS_TOKEN environment variable for API calls (MVP mode).
 *
 * To upgrade to full OAuth:
 * 1. Register a redirect URI in your Meta App dashboard: /auth/meta/callback
 * 2. Exchange the code for a short-lived token
 * 3. Exchange the short-lived token for a long-lived token (60 days)
 * 4. Store the encrypted long-lived token in the instagram_accounts table
 *
 * Required permissions:
 *   instagram_basic, instagram_manage_comments, instagram_manage_messages,
 *   pages_show_list, pages_read_engagement, pages_manage_metadata
 */

const router = Router();

const META_APP_ID = process.env.META_APP_ID;
const META_APP_SECRET = process.env.META_APP_SECRET;
const APP_BASE_URL = process.env.APP_BASE_URL || "https://localhost";
const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v20.0";

/**
 * GET /auth/meta/start
 * Redirects the user to Facebook's OAuth dialog.
 */
router.get("/start", (req, res) => {
  if (!META_APP_ID) {
    res.status(501).json({
      error: "META_APP_ID is not configured. Set it in environment variables to enable OAuth.",
      instructions: "See .env.example for required variables.",
    });
    return;
  }

  const redirectUri = encodeURIComponent(`${APP_BASE_URL}/api/auth/meta/callback`);
  const scope = [
    "instagram_basic",
    "instagram_manage_comments",
    "instagram_manage_messages",
    "pages_show_list",
    "pages_read_engagement",
    "pages_manage_metadata",
  ].join(",");

  const state = Buffer.from(JSON.stringify({ ts: Date.now() })).toString("base64");
  const oauthUrl =
    `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth` +
    `?client_id=${META_APP_ID}` +
    `&redirect_uri=${redirectUri}` +
    `&scope=${encodeURIComponent(scope)}` +
    `&response_type=code` +
    `&state=${state}`;

  logger.info("Redirecting to Meta OAuth");
  res.redirect(oauthUrl);
});

/**
 * GET /auth/meta/callback
 * Receives the OAuth code and exchanges it for a long-lived token.
 * TODO: Store encrypted token in instagram_accounts table.
 */
router.get("/callback", async (req, res) => {
  const { code, error, error_description } = req.query as Record<string, string>;

  if (error) {
    logger.warn({ error, error_description }, "Meta OAuth error");
    return res.redirect(`/?error=${encodeURIComponent(error_description || error)}`);
  }

  if (!code) {
    return res.status(400).json({ error: "Missing OAuth code" });
  }

  if (!META_APP_ID || !META_APP_SECRET) {
    return res.status(501).json({
      error: "META_APP_ID and META_APP_SECRET must be configured to complete OAuth.",
    });
  }

  try {
    const redirectUri = encodeURIComponent(`${APP_BASE_URL}/api/auth/meta/callback`);

    // Exchange code for short-lived token
    const tokenRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token` +
      `?client_id=${META_APP_ID}` +
      `&client_secret=${META_APP_SECRET}` +
      `&redirect_uri=${redirectUri}` +
      `&code=${code}`,
    );
    const tokenJson = (await tokenRes.json()) as any;

    if (tokenJson.error) {
      logger.error({ err: tokenJson.error }, "Failed to exchange OAuth code");
      return res.status(400).json({ error: "OAuth code exchange failed", details: tokenJson.error });
    }

    // TODO: Exchange for long-lived token and store in DB
    // For now, log success and redirect to Instagram settings page
    logger.info("Meta OAuth code exchanged successfully — storing token is TODO");

    res.redirect("/instagram?connected=1");
  } catch (err: any) {
    logger.error({ err: err.message }, "Meta OAuth callback error");
    res.status(500).json({ error: "OAuth callback failed" });
  }
});

export default router;

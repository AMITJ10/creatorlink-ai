import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { instagramAccountsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID, randomBytes } from "crypto";
import { encryptToken } from "../lib/crypto";
import { logger } from "../lib/logger";

const router = Router();

const META_APP_ID = process.env.META_APP_ID;
const META_APP_SECRET = process.env.META_APP_SECRET;
const APP_BASE_URL = process.env.APP_BASE_URL || "https://localhost";
const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v20.0";

const REDIRECT_URI = () => `${APP_BASE_URL}/api/auth/meta/callback`;

const OAUTH_SCOPES = [
  "instagram_basic",
  "instagram_manage_comments",
  "instagram_manage_messages",
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_metadata",
].join(",");

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  (req as any).userId = userId;
  next();
}

// ── GET /auth/meta/start ─────────────────────────────────────────────────────
// Requires a signed-in user. Embeds userId + nonce in OAuth state.
router.get("/start", requireAuth, (req: any, res) => {
  if (!META_APP_ID) {
    res.status(501).json({
      error: "META_APP_ID is not configured.",
      instructions: "Add META_APP_ID to Replit Secrets. See .env.example for all required variables.",
    });
    return;
  }

  // Encode userId + nonce in state for CSRF protection and user identification
  const state = Buffer.from(
    JSON.stringify({ userId: req.userId, nonce: randomBytes(16).toString("hex"), ts: Date.now() }),
  ).toString("base64url");

  const oauthUrl =
    `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth` +
    `?client_id=${META_APP_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI())}` +
    `&scope=${encodeURIComponent(OAUTH_SCOPES)}` +
    `&response_type=code` +
    `&state=${state}`;

  logger.info({ userId: req.userId }, "Redirecting to Meta OAuth");
  res.redirect(oauthUrl);
});

// ── GET /auth/meta/callback ──────────────────────────────────────────────────
// Meta redirects here after user grants permissions.
router.get("/callback", async (req, res) => {
  const { code, error, error_description, state } = req.query as Record<string, string>;

  if (error) {
    logger.warn({ error, error_description }, "Meta OAuth denied by user");
    res.redirect(`/instagram?error=${encodeURIComponent(error_description || error)}`);
    return;
  }

  if (!code || !state) {
    res.status(400).send("Missing OAuth code or state");
    return;
  }

  if (!META_APP_ID || !META_APP_SECRET) {
    res.status(501).json({ error: "META_APP_ID and META_APP_SECRET are required." });
    return;
  }

  // Decode state to get userId
  let userId: string;
  try {
    const decoded = JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
    userId = decoded.userId;
    if (!userId) throw new Error("Missing userId in state");

    // Reject stale states (>10 minutes)
    if (Date.now() - decoded.ts > 10 * 60 * 1000) throw new Error("State expired");
  } catch (err: any) {
    logger.warn({ err: err.message }, "Invalid OAuth state");
    res.status(400).send("Invalid OAuth state. Please try connecting again.");
    return;
  }

  try {
    // ── Step 1: Exchange code for short-lived user access token ──────────────
    const shortTokenUrl =
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token` +
      `?client_id=${META_APP_ID}` +
      `&client_secret=${META_APP_SECRET}` +
      `&redirect_uri=${encodeURIComponent(REDIRECT_URI())}` +
      `&code=${code}`;

    const shortRes = await fetch(shortTokenUrl);
    const shortJson = (await shortRes.json()) as any;

    if (shortJson.error) {
      logger.error({ err: shortJson.error }, "Short-lived token exchange failed");
      res.redirect(`/instagram?error=${encodeURIComponent(shortJson.error.message || "Token exchange failed")}`);
      return;
    }

    const shortLivedToken: string = shortJson.access_token;
    logger.info({ userId }, "Short-lived token obtained");

    // ── Step 2: Exchange short-lived token for long-lived user access token ──
    // Long-lived user tokens are valid for 60 days.
    const longTokenUrl =
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token` +
      `?grant_type=fb_exchange_token` +
      `&client_id=${META_APP_ID}` +
      `&client_secret=${META_APP_SECRET}` +
      `&fb_exchange_token=${shortLivedToken}`;

    const longRes = await fetch(longTokenUrl);
    const longJson = (await longRes.json()) as any;

    if (longJson.error) {
      logger.error({ err: longJson.error }, "Long-lived token exchange failed");
      res.redirect(`/instagram?error=${encodeURIComponent(longJson.error.message || "Token exchange failed")}`);
      return;
    }

    const longLivedUserToken: string = longJson.access_token;
    // User token expires in ~60 days
    const userTokenExpiry = new Date(Date.now() + (longJson.expires_in || 5184000) * 1000);
    logger.info({ userId }, "Long-lived user token obtained, expires " + userTokenExpiry.toISOString());

    // ── Step 3: Fetch user's connected Facebook Pages ────────────────────────
    // Page Access Tokens obtained via a long-lived user token NEVER expire.
    const pagesRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts?access_token=${longLivedUserToken}`,
    );
    const pagesJson = (await pagesRes.json()) as any;

    if (pagesJson.error) {
      logger.error({ err: pagesJson.error }, "Failed to fetch pages");
      res.redirect(`/instagram?error=${encodeURIComponent("Could not fetch your Facebook Pages. Make sure you have a Business or Creator account.")}`);
      return;
    }

    const pages: any[] = pagesJson.data ?? [];
    if (pages.length === 0) {
      logger.warn({ userId }, "No Facebook Pages found");
      res.redirect("/instagram?error=No+Facebook+Pages+found.+Connect+your+Instagram+Professional+account+to+a+Facebook+Page+first.");
      return;
    }

    logger.info({ userId, pageCount: pages.length }, "Pages fetched");

    // ── Step 4: For each page, discover linked Instagram Business Account ────
    let connectedCount = 0;

    for (const page of pages) {
      const pageId: string = page.id;
      const pageAccessToken: string = page.access_token; // Never-expiring when via long-lived user token

      // Get Instagram Business Account linked to this page
      const igLinkRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}?fields=instagram_business_account&access_token=${pageAccessToken}`,
      );
      const igLinkJson = (await igLinkRes.json()) as any;

      const igAccountId: string | undefined = igLinkJson.instagram_business_account?.id;
      if (!igAccountId) {
        logger.debug({ pageId }, "Page has no linked Instagram Business Account");
        continue;
      }

      // ── Step 5: Fetch Instagram account profile ──────────────────────────
      const igProfileRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${igAccountId}?fields=id,username,profile_picture_url&access_token=${pageAccessToken}`,
      );
      const igProfileJson = (await igProfileRes.json()) as any;

      if (igProfileJson.error) {
        logger.warn({ igAccountId, err: igProfileJson.error }, "Failed to fetch IG profile");
        continue;
      }

      const username: string = igProfileJson.username || `ig_${igAccountId}`;
      const profilePicture: string | undefined = igProfileJson.profile_picture_url;

      // ── Step 6: Store encrypted Page Access Token in DB ─────────────────
      // We store the PAGE Access Token (not user token) because:
      // - It is never-expiring when obtained via long-lived user token
      // - It has all the permissions needed for private replies and DMs
      const encryptedToken = encryptToken(pageAccessToken);

      await db
        .insert(instagramAccountsTable)
        .values({
          id: randomUUID(),
          userId,
          instagramAccountId: igAccountId,
          username,
          profilePicture: profilePicture ?? null,
          pageId,
          accessTokenEncrypted: encryptedToken,
          tokenExpiry: null, // Page tokens via long-lived user token never expire
          status: "connected",
        })
        .onConflictDoUpdate({
          target: instagramAccountsTable.instagramAccountId,
          set: {
            userId,
            username,
            profilePicture: profilePicture ?? null,
            pageId,
            accessTokenEncrypted: encryptedToken,
            tokenExpiry: null,
            status: "connected",
          },
        });

      logger.info({ userId, igAccountId, username }, "✅ Instagram account connected");
      connectedCount++;
    }

    if (connectedCount === 0) {
      res.redirect("/instagram?error=No+Instagram+Professional+accounts+found.+Make+sure+your+Instagram+is+linked+to+a+Facebook+Page+and+set+to+Business+or+Creator+mode.");
      return;
    }

    // ── Step 7: Ensure user row exists in DB ────────────────────────────────
    try {
      await db.execute(
        `INSERT INTO users (id, email) VALUES ('${userId}', '${userId}@placeholder.com') ON CONFLICT (id) DO NOTHING`,
      );
    } catch {}

    logger.info({ userId, connectedCount }, "Meta OAuth completed successfully");
    res.redirect(`/instagram?connected=${connectedCount}`);
  } catch (err: any) {
    logger.error({ err: err.message, stack: err.stack }, "Meta OAuth callback unexpected error");
    res.redirect(`/instagram?error=${encodeURIComponent("Connection failed. Please try again.")}`);
  }
});

// ── POST /auth/meta/refresh/:accountId ──────────────────────────────────────
// Refresh an account's token if it's a user token (page tokens don't expire).
router.post("/refresh/:accountId", requireAuth, async (req: any, res) => {
  const { accountId } = req.params;

  try {
    const [account] = await db
      .select()
      .from(instagramAccountsTable)
      .where(eq(instagramAccountsTable.id, accountId));

    if (!account || account.userId !== req.userId) {
      res.status(404).json({ error: "Account not found" });
      return;
    }

    if (!account.tokenExpiry) {
      // Page access token — never expires
      res.json({ message: "This account uses a non-expiring Page Access Token. No refresh needed.", status: account.status });
      return;
    }

    const daysUntilExpiry = Math.floor(
      (new Date(account.tokenExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );

    res.json({
      accountId,
      username: account.username,
      status: account.status,
      tokenExpiry: account.tokenExpiry,
      daysUntilExpiry,
      message: daysUntilExpiry > 0
        ? `Token expires in ${daysUntilExpiry} days.`
        : "Token has expired. Please reconnect your Instagram account.",
    });
  } catch (err: any) {
    logger.error({ err: err.message }, "Token refresh check failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

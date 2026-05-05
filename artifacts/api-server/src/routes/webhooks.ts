import { Router } from "express";
import { createHmac, randomUUID } from "crypto";
import { db } from "@workspace/db";
import {
  campaignsTable,
  commentEventsTable,
  dmEventsTable,
  instagramAccountsTable,
  webhookLogsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  doesKeywordMatch,
  sendInstagramPrivateReply,
  sendInstagramPublicReply,
  resolveAccessToken,
} from "../lib/meta";
import { decryptToken } from "../lib/crypto";
import { checkDmLimit, incrementDmsUsed } from "./subscriptions";
import { logger } from "../lib/logger";

const router = Router();

const VERIFY_TOKEN = process.env.META_VERIFY_TOKEN || "creatorlink_webhook_secret";
const APP_SECRET = process.env.META_APP_SECRET || "";
const APP_URL = process.env.APP_BASE_URL || "https://example.com";

// ── GET /webhooks/instagram — Meta verification challenge ───────────────────

router.get("/instagram", (req, res) => {
  const mode = req.query["hub.mode"] as string;
  const token = req.query["hub.verify_token"] as string;
  const challenge = req.query["hub.challenge"] as string;

  logger.info({ mode, token: token?.slice(0, 8) + "…" }, "Webhook verification attempt");

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    logger.info("✅ Webhook verified successfully");
    res.status(200).send(challenge);
    return;
  }

  logger.warn({ mode, receivedToken: token }, "❌ Webhook verification FAILED — token mismatch");
  res.status(403).send("Forbidden");
});

// ── POST /webhooks/instagram — Receive Meta events ─────────────────────────

router.post("/instagram", async (req, res) => {
  // Verify X-Hub-Signature-256 against APP_SECRET
  const signature = req.headers["x-hub-signature-256"] as string | undefined;
  let signatureValid: boolean | null = null;

  if (APP_SECRET && signature) {
    const rawBody: Buffer = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body));
    const expected = "sha256=" + createHmac("sha256", APP_SECRET).update(rawBody).digest("hex");
    signatureValid = signature === expected;
    if (!signatureValid) {
      logger.warn("❌ Invalid webhook signature — rejecting");
      res.status(403).json({ error: "Invalid signature" });
      return;
    }
  }

  // Always respond 200 immediately — Meta requires fast response
  res.json({ received: true });

  // Parse body (raw Buffer when content-type is application/json)
  let body: any;
  try {
    body = Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString()) : req.body;
  } catch {
    logger.error("Failed to parse webhook body");
    return;
  }

  logger.info({ object: body?.object, entries: body?.entry?.length }, "Webhook received");

  const entries = body?.entry ?? [];
  let commentsFound = 0;
  let campaignsMatched = 0;
  let errorMessage: string | undefined;

  try {
    for (const entry of entries) {
      // entry.id is the IG Business Account ID that received the event
      const igAccountId: string | undefined = entry?.id;
      const changes: any[] = entry?.changes ?? [];

      for (const change of changes) {
        if (change.field !== "comments") continue;
        commentsFound++;
        const matched = await processCommentEvent(change.value, igAccountId);
        if (matched) campaignsMatched++;
      }
    }
  } catch (err: any) {
    logger.error({ err: err.message }, "Webhook processing error");
    errorMessage = err.message;
  }

  // Log raw payload for the debug panel
  try {
    await db.insert(webhookLogsTable).values({
      id: randomUUID(),
      source: "meta",
      rawPayload: body as any,
      signatureValid,
      commentsFound: String(commentsFound),
      campaignsMatched: String(campaignsMatched),
      errorMessage: errorMessage ?? null,
    });
  } catch (err: any) {
    logger.error({ err: err.message }, "Failed to store webhook log");
  }
});

// ── Comment event processor ─────────────────────────────────────────────────

async function processCommentEvent(
  value: any,
  igAccountIdFromEntry: string | undefined,
): Promise<boolean> {
  const commentId: string | undefined = value?.id;
  const rawText: string | undefined = value?.text;
  // mediaId: the post/reel that was commented on
  const mediaId: string | undefined = value?.media?.id ?? value?.post_id ?? value?.media_id;
  const fromId: string | undefined = value?.from?.id;
  const fromName: string = value?.from?.name ?? value?.from?.username ?? "";

  if (!commentId || !rawText) {
    logger.debug({ value }, "Skipping — missing commentId or text");
    return false;
  }

  logger.info({ commentId, mediaId, fromId, text: rawText.slice(0, 60) }, "Processing comment");

  // ── 1. Duplicate protection ───────────────────────────────────────────────
  const existing = await db
    .select({ id: commentEventsTable.id })
    .from(commentEventsTable)
    .where(eq(commentEventsTable.instagramCommentId, commentId));

  if (existing.length > 0) {
    logger.info({ commentId }, "Duplicate comment — skipping");
    return false;
  }

  // ── 2. Multi-user account routing ─────────────────────────────────────────
  // Look up which instagram_account owns this IG Business Account ID.
  // This is the critical step for multi-user support.
  let igAccount: typeof instagramAccountsTable.$inferSelect | undefined;

  if (igAccountIdFromEntry) {
    const [found] = await db
      .select()
      .from(instagramAccountsTable)
      .where(eq(instagramAccountsTable.instagramAccountId, igAccountIdFromEntry));
    igAccount = found;
  }

  // ── 3. Find matching active campaign ─────────────────────────────────────
  let campaigns;
  if (igAccount) {
    // Scoped to the account owner — multi-user safe
    campaigns = await db
      .select()
      .from(campaignsTable)
      .where(
        and(
          eq(campaignsTable.status, "active"),
          eq(campaignsTable.userId, igAccount.userId),
        ),
      );
  } else {
    // Fallback: search all active campaigns (for dev/testing without a linked account)
    campaigns = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.status, "active"));
  }

  // Match by postId + keyword. Fall back to keyword-only when no mediaId (testing).
  let matchingCampaign = campaigns.find(
    (c) => c.postId === mediaId && doesKeywordMatch(rawText, c.keyword),
  );

  if (!matchingCampaign && !mediaId) {
    matchingCampaign = campaigns.find((c) => doesKeywordMatch(rawText, c.keyword));
  }

  if (!matchingCampaign) {
    logger.debug({ commentId, mediaId, text: rawText }, "No matching campaign found");
    return false;
  }

  logger.info(
    { campaignId: matchingCampaign.id, keyword: matchingCampaign.keyword, userId: matchingCampaign.userId },
    "Campaign matched",
  );

  // ── 4. DM limit enforcement ───────────────────────────────────────────────
  const limitCheck = await checkDmLimit(matchingCampaign.userId);
  if (!limitCheck.allowed) {
    logger.warn(
      { userId: matchingCampaign.userId, used: limitCheck.used, limit: limitCheck.limit },
      "⚠️  DM limit reached — skipping DM send",
    );
    // Still record the comment event, but skip the DM
    await db.insert(commentEventsTable).values({
      id: randomUUID(),
      campaignId: matchingCampaign.id,
      userId: matchingCampaign.userId,
      instagramCommentId: commentId,
      commenterUserId: fromId ?? null,
      commenterUsername: fromName || null,
      commentText: rawText,
      postId: mediaId ?? matchingCampaign.postId,
      matchedKeyword: matchingCampaign.keyword,
    });
    await db
      .update(campaignsTable)
      .set({ commentsCount: matchingCampaign.commentsCount + 1, updatedAt: new Date() })
      .where(eq(campaignsTable.id, matchingCampaign.id));
    return true;
  }

  // ── 5. Resolve access token ───────────────────────────────────────────────
  let accessToken: string | null = null;

  // Prefer the account linked to this campaign
  const accountToUse = igAccount ?? (matchingCampaign.instagramAccountId
    ? await db
        .select()
        .from(instagramAccountsTable)
        .where(eq(instagramAccountsTable.id, matchingCampaign.instagramAccountId))
        .then((r) => r[0])
    : undefined);

  if (accountToUse) {
    accessToken = resolveAccessToken(accountToUse.accessTokenEncrypted, decryptToken);
  }
  if (!accessToken) {
    accessToken = resolveAccessToken(null, decryptToken); // env fallback
  }

  // ── 6. Record comment event ───────────────────────────────────────────────
  const commentEventId = randomUUID();
  await db.insert(commentEventsTable).values({
    id: commentEventId,
    campaignId: matchingCampaign.id,
    userId: matchingCampaign.userId,
    instagramCommentId: commentId,
    commenterUserId: fromId ?? null,
    commenterUsername: fromName || null,
    commentText: rawText,
    postId: mediaId ?? matchingCampaign.postId,
    matchedKeyword: matchingCampaign.keyword,
  });

  await db
    .update(campaignsTable)
    .set({ commentsCount: matchingCampaign.commentsCount + 1, updatedAt: new Date() })
    .where(eq(campaignsTable.id, matchingCampaign.id));

  // ── 7. Build DM message ───────────────────────────────────────────────────
  const shortLink = matchingCampaign.shortCode
    ? `${APP_URL}/r/${matchingCampaign.shortCode}`
    : matchingCampaign.destinationUrl;

  const firstName = fromName.split(" ")[0] || "there";
  const dmText = matchingCampaign.dmMessageText
    .replace(/\{\{first_name\}\}/gi, firstName)
    .replace(/\{\{link\}\}/gi, shortLink);

  // ── 8. Send public comment reply (optional, non-fatal) ───────────────────
  if (matchingCampaign.publicReplyText && accessToken) {
    try {
      const result = await sendInstagramPublicReply(
        commentId,
        matchingCampaign.publicReplyText,
        accessToken,
      );
      if (!result.success) {
        logger.warn({ commentId, err: result.error }, "Public reply failed (non-fatal)");
      }
    } catch (err: any) {
      logger.warn({ err: err.message }, "Public reply threw (non-fatal)");
    }
  }

  // ── 9. Send private DM via private_replies endpoint ───────────────────────
  await sendDm({
    campaign: matchingCampaign,
    commentEventId,
    igCommentId: commentId,
    recipientId: fromId,
    messageText: dmText,
    accessToken,
  });

  return true;
}

// ── DM sender ────────────────────────────────────────────────────────────────

async function sendDm(opts: {
  campaign: any;
  commentEventId: string;
  igCommentId: string;
  recipientId: string | undefined;
  messageText: string;
  accessToken: string | null;
}) {
  const { campaign, commentEventId, igCommentId, recipientId, messageText, accessToken } = opts;
  const dmEventId = randomUUID();

  // Record DM as pending
  await db.insert(dmEventsTable).values({
    id: dmEventId,
    campaignId: campaign.id,
    userId: campaign.userId,
    commentEventId,
    recipientUserId: recipientId ?? null,
    recipientUsername: null,
    messageText,
    status: "pending",
  });

  if (!accessToken) {
    logger.warn({ dmEventId }, "No access token — marking as permission_error");
    await db
      .update(dmEventsTable)
      .set({ status: "permission_error", errorMessage: "No META_ACCESS_TOKEN configured. Add to Replit Secrets or connect your Instagram account." })
      .where(eq(dmEventsTable.id, dmEventId));
    return;
  }

  try {
    // POST /{ig-comment-id}/private_replies — official Meta endpoint
    const result = await sendInstagramPrivateReply(igCommentId, messageText, accessToken);

    if (result.success) {
      await db
        .update(dmEventsTable)
        .set({ status: "sent", sentAt: new Date() })
        .where(eq(dmEventsTable.id, dmEventId));

      await db
        .update(campaignsTable)
        .set({ dmsSentCount: campaign.dmsSentCount + 1, updatedAt: new Date() })
        .where(eq(campaignsTable.id, campaign.id));

      // Track DM usage against the user's subscription limit
      await incrementDmsUsed(campaign.userId);

      logger.info({ dmEventId, igCommentId }, "✅ Private reply sent");
    } else {
      const errMsg = (result.error || "Meta API returned failure").slice(0, 500);
      logger.error({ dmEventId, igCommentId, err: errMsg, code: result.code }, "❌ Private reply failed");

      // Mark as permission_error for auth failures (code 10 = permission denied)
      const status = result.code === 10 || result.code === 200 ? "permission_error" : "failed";
      await db
        .update(dmEventsTable)
        .set({ status, errorMessage: errMsg })
        .where(eq(dmEventsTable.id, dmEventId));
    }
  } catch (err: any) {
    logger.error({ dmEventId, err: err.message }, "DM send threw exception");
    await db
      .update(dmEventsTable)
      .set({ status: "failed", errorMessage: err.message?.slice(0, 500) })
      .where(eq(dmEventsTable.id, dmEventId));
  }
}

export default router;

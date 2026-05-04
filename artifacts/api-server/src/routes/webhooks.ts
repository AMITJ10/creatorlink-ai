import { Router } from "express";
import { createHmac } from "crypto";
import { randomUUID } from "crypto";
import { db } from "@workspace/db";
import {
  campaignsTable,
  commentEventsTable,
  dmEventsTable,
  instagramAccountsTable,
  webhookLogsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  doesKeywordMatch,
  sendInstagramPrivateReply,
  sendInstagramPublicReply,
  resolveAccessToken,
} from "../lib/meta";
import { decryptToken } from "../lib/crypto";
import { logger } from "../lib/logger";

const router = Router();

const VERIFY_TOKEN = process.env.META_VERIFY_TOKEN || "creatorlink_webhook_secret";
const APP_SECRET = process.env.META_APP_SECRET || "";
const APP_URL = process.env.APP_BASE_URL || "https://example.com";

// ── GET  /webhooks/instagram — Meta verification challenge ──────────────────

router.get("/instagram", (req, res) => {
  const mode = req.query["hub.mode"] as string;
  const token = req.query["hub.verify_token"] as string;
  const challenge = req.query["hub.challenge"] as string;

  logger.info({ mode, token: token?.slice(0, 6) + "…" }, "Webhook verification attempt");

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    logger.info("✅ Webhook verified successfully");
    res.status(200).send(challenge);
    return;
  }

  logger.warn({ mode, token }, "Webhook verification FAILED — token mismatch");
  res.status(403).send("Forbidden");
});

// ── POST /webhooks/instagram — Receive Meta events ─────────────────────────

router.post("/instagram", async (req, res) => {
  // Verify X-Hub-Signature-256 if APP_SECRET is configured
  const signature = req.headers["x-hub-signature-256"] as string | undefined;
  let signatureValid: boolean | null = null;

  if (APP_SECRET && signature) {
    const rawBody: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
    const expected = "sha256=" + createHmac("sha256", APP_SECRET).update(rawBody).digest("hex");
    signatureValid = signature === expected;
    if (!signatureValid) {
      logger.warn({ signature, expected }, "Invalid webhook signature — rejecting");
      res.status(403).json({ error: "Invalid signature" });
      return;
    }
  }

  // Respond immediately to Meta (must be fast)
  res.json({ received: true });

  // Parse body (may be raw Buffer if Content-Type is application/json)
  let body: any;
  try {
    body = Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString()) : req.body;
  } catch {
    logger.error("Failed to parse webhook body");
    return;
  }

  logger.info({ object: body?.object, entryCount: body?.entry?.length }, "Webhook received");

  // Log raw payload for debugging
  const logId = randomUUID();
  const entries = body?.entry ?? [];
  let commentsFound = 0;
  let campaignsMatched = 0;
  let errorMessage: string | undefined;

  try {
    for (const entry of entries) {
      const changes = entry?.changes ?? [];
      for (const change of changes) {
        if (change.field !== "comments") continue;
        commentsFound++;
        const matched = await processCommentEvent(change.value);
        if (matched) campaignsMatched++;
      }
    }
  } catch (err: any) {
    logger.error({ err: err.message }, "Webhook processing error");
    errorMessage = err.message;
  }

  // Store webhook log
  try {
    await db.insert(webhookLogsTable).values({
      id: logId,
      source: "meta",
      rawPayload: body as any,
      signatureValid: signatureValid,
      commentsFound: String(commentsFound),
      campaignsMatched: String(campaignsMatched),
      errorMessage: errorMessage ?? null,
    });
  } catch (err: any) {
    logger.error({ err: err.message }, "Failed to store webhook log");
  }
});

// ── Comment event processor ─────────────────────────────────────────────────

async function processCommentEvent(value: any): Promise<boolean> {
  const commentId: string | undefined = value?.id;
  const rawText: string | undefined = value?.text;
  // mediaId is the post/reel ID the comment was made on
  const mediaId: string | undefined = value?.media?.id ?? value?.post_id ?? value?.media_id;
  const fromId: string | undefined = value?.from?.id;
  const fromName: string = value?.from?.name ?? value?.from?.username ?? "";

  if (!commentId || !rawText) {
    logger.debug({ value }, "Skipping comment event — missing commentId or text");
    return false;
  }

  logger.info({ commentId, mediaId, fromId, text: rawText.slice(0, 50) }, "Processing comment event");

  // ── 1. Duplicate check ────────────────────────────────────────────────────
  const existing = await db
    .select({ id: commentEventsTable.id })
    .from(commentEventsTable)
    .where(eq(commentEventsTable.instagramCommentId, commentId));

  if (existing.length > 0) {
    logger.info({ commentId }, "Duplicate comment — skipping");
    return false;
  }

  // ── 2. Find matching active campaign ──────────────────────────────────────
  const allActiveCampaigns = await db
    .select()
    .from(campaignsTable)
    .where(eq(campaignsTable.status, "active"));

  // Match by postId + keyword. Fall back to keyword-only if no postId (for testing).
  let matchingCampaign = allActiveCampaigns.find(
    (c) => c.postId === mediaId && doesKeywordMatch(rawText, c.keyword),
  );

  // Fallback: keyword-only match (useful for dev/testing without real mediaId)
  if (!matchingCampaign && !mediaId) {
    matchingCampaign = allActiveCampaigns.find((c) => doesKeywordMatch(rawText, c.keyword));
  }

  if (!matchingCampaign) {
    logger.debug({ commentId, mediaId, text: rawText }, "No matching campaign found");
    return false;
  }

  logger.info({ campaignId: matchingCampaign.id, keyword: matchingCampaign.keyword }, "Campaign matched");

  // ── 3. Resolve access token ────────────────────────────────────────────────
  let accessToken: string | null = null;

  if (matchingCampaign.instagramAccountId) {
    const [igAccount] = await db
      .select({ accessTokenEncrypted: instagramAccountsTable.accessTokenEncrypted })
      .from(instagramAccountsTable)
      .where(eq(instagramAccountsTable.id, matchingCampaign.instagramAccountId));

    if (igAccount) {
      accessToken = resolveAccessToken(igAccount.accessTokenEncrypted, decryptToken);
    }
  }

  // Fall back to global env token
  if (!accessToken) {
    accessToken = resolveAccessToken(null, decryptToken);
  }

  // ── 4. Record comment event ───────────────────────────────────────────────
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

  // Increment campaign comment count
  await db
    .update(campaignsTable)
    .set({ commentsCount: matchingCampaign.commentsCount + 1, updatedAt: new Date() })
    .where(eq(campaignsTable.id, matchingCampaign.id));

  // ── 5. Build DM message ───────────────────────────────────────────────────
  const shortLink = matchingCampaign.shortCode
    ? `${APP_URL}/r/${matchingCampaign.shortCode}`
    : matchingCampaign.destinationUrl;

  const firstName = fromName.split(" ")[0] || "there";
  const dmText = matchingCampaign.dmMessageText
    .replace(/\{\{first_name\}\}/gi, firstName)
    .replace(/\{\{link\}\}/gi, shortLink);

  // ── 6. Send public comment reply (optional) ────────────────────────────────
  if (matchingCampaign.publicReplyText && accessToken) {
    try {
      const replyResult = await sendInstagramPublicReply(commentId, matchingCampaign.publicReplyText, accessToken);
      if (!replyResult.success) {
        logger.warn({ commentId, err: replyResult.error }, "Public reply failed (non-fatal)");
      }
    } catch (err: any) {
      logger.warn({ err: err.message }, "Public reply threw (non-fatal)");
    }
  }

  // ── 7. Send private reply / DM ────────────────────────────────────────────
  // commentId = the Instagram comment ID needed by the private_replies endpoint
  await sendDm(matchingCampaign, commentEventId, commentId, fromId, dmText, accessToken);

  return true;
}

async function sendDm(
  campaign: any,
  commentEventId: string,
  igCommentId: string,
  recipientId: string | undefined,
  messageText: string,
  accessToken: string | null,
) {
  const dmEventId = randomUUID();

  // Persist dm_event in pending state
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
    logger.warn({ dmEventId }, "No access token available — marking DM as permission_error");
    await db
      .update(dmEventsTable)
      .set({ status: "permission_error", errorMessage: "No META_ACCESS_TOKEN configured" })
      .where(eq(dmEventsTable.id, dmEventId));
    return;
  }

  if (!recipientId) {
    logger.warn({ dmEventId }, "No recipientId in webhook payload — cannot send DM");
    await db
      .update(dmEventsTable)
      .set({ status: "failed", errorMessage: "No recipient user ID in webhook payload" })
      .where(eq(dmEventsTable.id, dmEventId));
    return;
  }

  try {
    // Instagram private replies: POST /{ig-comment-id}/private_replies
    // Requires the original comment ID (NOT the recipient's user ID)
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
      logger.info({ dmEventId, recipientId }, "✅ DM sent successfully");
    } else {
      const errMsg = result.error || "Meta API returned failure";
      logger.error({ dmEventId, recipientId, err: errMsg, code: result.code }, "❌ DM failed");
      await db
        .update(dmEventsTable)
        .set({ status: "failed", errorMessage: errMsg.slice(0, 500) })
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

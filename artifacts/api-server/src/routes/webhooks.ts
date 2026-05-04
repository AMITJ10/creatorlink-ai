import { Router } from "express";
import { createHmac } from "crypto";
import { db } from "@workspace/db";
import { campaignsTable, commentEventsTable, dmEventsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { logger } from "../lib/logger";

const router = Router();

const WEBHOOK_VERIFY_TOKEN = process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || "creatorlink_webhook_secret";
const APP_SECRET = process.env.META_APP_SECRET || "";

// GET - Meta webhook verification challenge
router.get("/instagram", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === WEBHOOK_VERIFY_TOKEN) {
    logger.info("Webhook verified");
    return res.status(200).send(challenge);
  }

  res.status(403).send("Forbidden");
});

// POST - Receive Instagram comment events
router.post("/instagram", async (req, res) => {
  // Verify signature
  const signature = req.headers["x-hub-signature-256"] as string;
  if (APP_SECRET && signature) {
    const expectedSig = "sha256=" + createHmac("sha256", APP_SECRET)
      .update(req.body as Buffer)
      .digest("hex");
    if (signature !== expectedSig) {
      logger.warn("Invalid webhook signature");
      return res.status(403).json({ error: "Invalid signature" });
    }
  }

  // Respond immediately to Meta
  res.json({ received: true });

  try {
    const body = typeof req.body === "Buffer" || Buffer.isBuffer(req.body)
      ? JSON.parse(req.body.toString())
      : req.body;

    const entries = body?.entry ?? [];
    for (const entry of entries) {
      const changes = entry?.changes ?? [];
      for (const change of changes) {
        if (change.field !== "comments") continue;
        await processCommentEvent(change.value);
      }
    }
  } catch (err) {
    logger.error({ err }, "Error processing webhook");
  }
});

async function processCommentEvent(value: any) {
  const commentId = value?.id;
  const commentText = value?.text?.toUpperCase() ?? "";
  const postId = value?.media?.id ?? value?.post_id;
  const fromId = value?.from?.id;
  const fromName = value?.from?.name ?? "";

  if (!commentId || !commentText) return;

  // Find matching active campaigns
  const campaigns = await db
    .select()
    .from(campaignsTable)
    .where(eq(campaignsTable.status, "active"));

  const matchingCampaign = campaigns.find(c =>
    commentText.includes(c.keyword.toUpperCase())
  );

  if (!matchingCampaign) return;

  // Check for duplicate
  const existing = await db
    .select()
    .from(commentEventsTable)
    .where(eq(commentEventsTable.instagramCommentId, commentId));

  if (existing.length > 0) {
    logger.info({ commentId }, "Duplicate comment event, skipping");
    return;
  }

  // Store comment event
  const commentEventId = randomUUID();
  await db.insert(commentEventsTable).values({
    id: commentEventId,
    campaignId: matchingCampaign.id,
    userId: matchingCampaign.userId,
    instagramCommentId: commentId,
    commenterUserId: fromId,
    commenterUsername: fromName,
    commentText: value?.text ?? "",
    postId: postId ?? matchingCampaign.postId,
    matchedKeyword: matchingCampaign.keyword,
  });

  // Update campaign comment count
  await db.execute(
    `UPDATE campaigns SET comments_count = comments_count + 1, updated_at = NOW() WHERE id = '${matchingCampaign.id}'`
  );

  // Queue DM send (in production, use a queue like BullMQ)
  await sendDm(matchingCampaign, commentEventId, fromId, fromName);
}

async function sendDm(campaign: any, commentEventId: string, recipientId: string, recipientName: string) {
  const dmEventId = randomUUID();

  const shortLink = campaign.shortCode
    ? `${process.env.APP_URL || "https://example.com"}/r/${campaign.shortCode}`
    : campaign.destinationUrl;

  const firstName = recipientName.split(" ")[0] || "there";
  const messageText = campaign.dmMessageText
    .replace("{{first_name}}", firstName)
    .replace("{{link}}", shortLink);

  try {
    await db.insert(dmEventsTable).values({
      id: dmEventId,
      campaignId: campaign.id,
      userId: campaign.userId,
      commentEventId,
      recipientUserId: recipientId,
      recipientUsername: recipientName,
      messageText,
      status: "pending",
    });

    // In production: use Meta's Graph API to send DM
    // POST https://graph.facebook.com/v20.0/me/messages
    // For now, we'll mark as sent after simulated delay
    // TODO: Implement actual Meta API DM sending with encrypted token

    await db.execute(
      `UPDATE dm_events SET status = 'sent', sent_at = NOW() WHERE id = '${dmEventId}'`
    );
    await db.execute(
      `UPDATE campaigns SET dms_sent_count = dms_sent_count + 1, updated_at = NOW() WHERE id = '${campaign.id}'`
    );

    logger.info({ campaignId: campaign.id, recipientId }, "DM sent");
  } catch (err) {
    logger.error({ err, dmEventId }, "Failed to send DM");
    await db.execute(
      `UPDATE dm_events SET status = 'failed', error_message = 'Send failed' WHERE id = '${dmEventId}'`
    );
  }
}

export default router;

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import {
  campaignsTable,
  shortLinksTable,
  commentEventsTable,
  dmEventsTable,
} from "@workspace/db";
import { eq, and, desc, gte } from "drizzle-orm";
import { CreateCampaignBody, UpdateCampaignBody } from "@workspace/api-zod";
import { randomUUID, randomBytes } from "crypto";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

async function ensureUser(userId: string) {
  try {
    await db.execute(
      `INSERT INTO users (id, email) VALUES ('${userId}', '${userId}@placeholder.com') ON CONFLICT (id) DO NOTHING`,
    );
  } catch {}
}

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const campaigns = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.userId, req.userId));
    res.json(campaigns);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", requireAuth, async (req: any, res) => {
  const parsed = CreateCampaignBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error }); return; }

  try {
    await ensureUser(req.userId);
    const { name, postId, keyword, destinationUrl, publicReplyText, dmMessageText, utmParams, instagramAccountId } =
      parsed.data;

    const shortCode = randomBytes(4).toString("hex");
    const id = randomUUID();

    const [campaign] = await db
      .insert(campaignsTable)
      .values({
        id,
        userId: req.userId,
        instagramAccountId: instagramAccountId ?? null,
        name,
        postId,
        keyword: keyword.toUpperCase(),
        destinationUrl,
        publicReplyText,
        dmMessageText,
        status: "inactive",
        utmParams: utmParams ?? null,
        shortCode,
      })
      .returning();

    await db
      .insert(shortLinksTable)
      .values({
        id: randomUUID(),
        campaignId: id,
        userId: req.userId,
        shortCode,
        originalUrl: destinationUrl,
      })
      .onConflictDoNothing();

    res.status(201).json(campaign);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", requireAuth, async (req: any, res) => {
  try {
    const [campaign] = await db
      .select()
      .from(campaignsTable)
      .where(and(eq(campaignsTable.id, req.params.id), eq(campaignsTable.userId, req.userId)));
    if (!campaign) { res.status(404).json({ error: "Not found" }); return; }
    res.json(campaign);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:id", requireAuth, async (req: any, res) => {
  const parsed = UpdateCampaignBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  try {
    const updates: Record<string, any> = { ...parsed.data, updatedAt: new Date() };
    if (updates.keyword) updates.keyword = updates.keyword.toUpperCase();

    const [campaign] = await db
      .update(campaignsTable)
      .set(updates)
      .where(and(eq(campaignsTable.id, req.params.id), eq(campaignsTable.userId, req.userId)))
      .returning();
    if (!campaign) { res.status(404).json({ error: "Not found" }); return; }
    res.json(campaign);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", requireAuth, async (req: any, res) => {
  try {
    await db
      .delete(campaignsTable)
      .where(and(eq(campaignsTable.id, req.params.id), eq(campaignsTable.userId, req.userId)));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/:id/toggle", requireAuth, async (req: any, res) => {
  try {
    const [current] = await db
      .select()
      .from(campaignsTable)
      .where(and(eq(campaignsTable.id, req.params.id), eq(campaignsTable.userId, req.userId)));
    if (!current) { res.status(404).json({ error: "Not found" }); return; }

    const [campaign] = await db
      .update(campaignsTable)
      .set({
        status: current.status === "active" ? "inactive" : "active",
        updatedAt: new Date(),
      })
      .where(eq(campaignsTable.id, req.params.id))
      .returning();
    res.json(campaign);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id/analytics", requireAuth, async (req: any, res) => {
  try {
    const [campaign] = await db
      .select()
      .from(campaignsTable)
      .where(and(eq(campaignsTable.id, req.params.id), eq(campaignsTable.userId, req.userId)));
    if (!campaign) { res.status(404).json({ error: "Not found" }); return; }

    // Real analytics from DB
    const [commentEvents, dmEvents] = await Promise.all([
      db
        .select()
        .from(commentEventsTable)
        .where(eq(commentEventsTable.campaignId, campaign.id))
        .orderBy(desc(commentEventsTable.processedAt))
        .limit(200),
      db
        .select()
        .from(dmEventsTable)
        .where(eq(dmEventsTable.campaignId, campaign.id))
        .orderBy(desc(dmEventsTable.createdAt))
        .limit(200),
    ]);

    const dmsSent = dmEvents.filter((d) => d.status === "sent").length;
    const dmsFailed = dmEvents.filter((d) => d.status === "failed").length;
    const ctr = dmsSent > 0 ? Math.round((campaign.clicksCount / dmsSent) * 100) / 100 : 0;

    // Build daily data for last 7 days from real events
    const days = 7;
    const dailyData = Array.from({ length: days }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (days - 1 - i));
      const dateStr = d.toISOString().split("T")[0];
      const dayComments = commentEvents.filter(
        (e) => new Date(e.processedAt).toISOString().split("T")[0] === dateStr,
      ).length;
      const dayDms = dmEvents.filter(
        (e) =>
          e.status === "sent" &&
          new Date(e.createdAt).toISOString().split("T")[0] === dateStr,
      ).length;
      return { date: dateStr, comments: dayComments, dms: dayDms, clicks: 0 };
    });

    res.json({
      campaignId: campaign.id,
      commentsReceived: campaign.commentsCount,
      dmsSent,
      dmsFailed,
      linkClicks: campaign.clicksCount,
      clickThroughRate: ctr,
      dailyData,
      topKeyword: campaign.keyword,
      duplicatesSkipped: dmEvents.filter((d) => d.status === "skipped_duplicate").length,
      permissionErrors: dmEvents.filter((d) => d.status === "permission_error").length,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { campaignsTable, shortLinksTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateCampaignBody, UpdateCampaignBody } from "@workspace/api-zod";
import { randomUUID, randomBytes } from "crypto";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

// Ensure user row exists
async function ensureUser(userId: string, email?: string) {
  const existing = await db.query.usersTable?.findFirst?.({ where: eq((await import("@workspace/db")).usersTable, userId as any) });
  // Simple upsert approach
  try {
    await db.execute(
      `INSERT INTO users (id, email) VALUES ('${userId}', '${email || userId + "@placeholder.com"}') ON CONFLICT (id) DO NOTHING`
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
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error });

  try {
    const { name, postId, keyword, destinationUrl, publicReplyText, dmMessageText, utmParams, instagramAccountId } = parsed.data;

    const shortCode = randomBytes(4).toString("hex");
    const id = randomUUID();

    const [campaign] = await db.insert(campaignsTable).values({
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
    }).returning();

    // Create the short link
    await db.insert(shortLinksTable).values({
      id: randomUUID(),
      campaignId: id,
      userId: req.userId,
      shortCode,
      originalUrl: destinationUrl,
    }).onConflictDoNothing();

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
    if (!campaign) return res.status(404).json({ error: "Not found" });
    res.json(campaign);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:id", requireAuth, async (req: any, res) => {
  const parsed = UpdateCampaignBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  try {
    const updates: Record<string, any> = { ...parsed.data, updatedAt: new Date() };
    if (updates.keyword) updates.keyword = updates.keyword.toUpperCase();

    const [campaign] = await db
      .update(campaignsTable)
      .set(updates)
      .where(and(eq(campaignsTable.id, req.params.id), eq(campaignsTable.userId, req.userId)))
      .returning();
    if (!campaign) return res.status(404).json({ error: "Not found" });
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
    if (!current) return res.status(404).json({ error: "Not found" });

    const [campaign] = await db
      .update(campaignsTable)
      .set({ status: current.status === "active" ? "inactive" : "active", updatedAt: new Date() })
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
    if (!campaign) return res.status(404).json({ error: "Not found" });

    const ctr = campaign.dmsSentCount > 0
      ? Math.round((campaign.clicksCount / campaign.dmsSentCount) * 100) / 100
      : 0;

    // Generate mock daily data for last 7 days
    const dailyData = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return {
        date: date.toISOString().split("T")[0],
        comments: Math.floor(Math.random() * 10),
        dms: Math.floor(Math.random() * 8),
        clicks: Math.floor(Math.random() * 5),
      };
    });

    res.json({
      campaignId: campaign.id,
      commentsReceived: campaign.commentsCount,
      dmsSent: campaign.dmsSentCount,
      dmsFailed: 0,
      linkClicks: campaign.clicksCount,
      clickThroughRate: ctr,
      dailyData,
      topKeyword: campaign.keyword,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

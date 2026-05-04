import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import {
  campaignsTable,
  dmEventsTable,
  commentEventsTable,
} from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

router.get("/stats", requireAuth, async (req: any, res) => {
  try {
    const campaigns = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.userId, req.userId));

    const totalCampaigns = campaigns.length;
    const activeCampaigns = campaigns.filter((c) => c.status === "active").length;
    const totalComments = campaigns.reduce((s, c) => s + c.commentsCount, 0);
    const totalDmsSent = campaigns.reduce((s, c) => s + c.dmsSentCount, 0);
    const totalClicks = campaigns.reduce((s, c) => s + c.clicksCount, 0);
    const conversionRate =
      totalDmsSent > 0 ? Math.round((totalClicks / totalDmsSent) * 10000) / 100 : 0;

    // DMs this calendar month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const dmEvents = await db
      .select({ status: dmEventsTable.status, createdAt: dmEventsTable.createdAt })
      .from(dmEventsTable)
      .where(eq(dmEventsTable.userId, req.userId));

    const dmsThisMonth = dmEvents.filter(
      (d) => d.status === "sent" && new Date(d.createdAt) >= startOfMonth,
    ).length;

    res.json({
      totalCampaigns,
      activeCampaigns,
      totalComments,
      totalDmsSent,
      totalClicks,
      conversionRate,
      dmsThisMonth,
      dmsLimit: 100,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/activity", requireAuth, async (req: any, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 50);

    // Pull real events from DB
    const [commentEvents, dmEvents] = await Promise.all([
      db
        .select()
        .from(commentEventsTable)
        .where(eq(commentEventsTable.userId, req.userId))
        .orderBy(desc(commentEventsTable.processedAt))
        .limit(limit),
      db
        .select()
        .from(dmEventsTable)
        .where(eq(dmEventsTable.userId, req.userId))
        .orderBy(desc(dmEventsTable.createdAt))
        .limit(limit),
    ]);

    // Build campaign name map
    const campaigns = await db
      .select({ id: campaignsTable.id, name: campaignsTable.name })
      .from(campaignsTable)
      .where(eq(campaignsTable.userId, req.userId));
    const campaignMap = Object.fromEntries(campaigns.map((c) => [c.id, c.name]));

    const activity: any[] = [
      ...commentEvents.map((e) => ({
        id: `comment-${e.id}`,
        type: "comment_received",
        campaignName: campaignMap[e.campaignId] ?? "Unknown campaign",
        details: `"${e.commentText?.slice(0, 60)}" — ${e.commenterUsername || "anonymous"}`,
        timestamp: e.processedAt,
      })),
      ...dmEvents.map((e) => ({
        id: `dm-${e.id}`,
        type: e.status === "sent" ? "dm_sent" : e.status === "failed" ? "dm_failed" : "dm_pending",
        campaignName: campaignMap[e.campaignId] ?? "Unknown campaign",
        details:
          e.status === "sent"
            ? `DM sent to ${e.recipientUsername || e.recipientUserId || "user"}`
            : e.status === "failed"
            ? `DM failed: ${e.errorMessage?.slice(0, 60) ?? "unknown error"}`
            : "DM pending",
        timestamp: e.createdAt,
      })),
    ];

    activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json(activity.slice(0, 20));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

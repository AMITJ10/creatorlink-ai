import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { campaignsTable, dmEventsTable, commentEventsTable, clickEventsTable } from "@workspace/db";
import { eq, and, count, sum } from "drizzle-orm";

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
    const activeCampaigns = campaigns.filter(c => c.status === "active").length;
    const totalComments = campaigns.reduce((sum, c) => sum + c.commentsCount, 0);
    const totalDmsSent = campaigns.reduce((sum, c) => sum + c.dmsSentCount, 0);
    const totalClicks = campaigns.reduce((sum, c) => sum + c.clicksCount, 0);
    const conversionRate = totalDmsSent > 0
      ? Math.round((totalClicks / totalDmsSent) * 10000) / 100
      : 0;

    res.json({
      totalCampaigns,
      activeCampaigns,
      totalComments,
      totalDmsSent,
      totalClicks,
      conversionRate,
      dmsThisMonth: totalDmsSent,
      dmsLimit: 100,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/activity", requireAuth, async (req: any, res) => {
  try {
    const campaigns = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.userId, req.userId));

    // Generate recent activity from campaign data
    const activity: any[] = [];
    for (const campaign of campaigns.slice(0, 5)) {
      if (campaign.dmsSentCount > 0) {
        activity.push({
          id: `dm-${campaign.id}`,
          type: "dm_sent",
          campaignName: campaign.name,
          keyword: campaign.keyword,
          timestamp: campaign.updatedAt,
          details: `Sent DM to commenter on "${campaign.name}"`,
        });
      }
      if (campaign.commentsCount > 0) {
        activity.push({
          id: `comment-${campaign.id}`,
          type: "comment_received",
          campaignName: campaign.name,
          keyword: campaign.keyword,
          timestamp: campaign.updatedAt,
          details: `Keyword "${campaign.keyword}" triggered`,
        });
      }
    }

    activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json(activity.slice(0, 10));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

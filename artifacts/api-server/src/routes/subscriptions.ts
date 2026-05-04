import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { campaignsTable, instagramAccountsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";

const router = Router();

const PLAN_LIMITS = {
  free: { dmsLimit: 100, campaignsLimit: 1, accountsLimit: 1 },
  starter: { dmsLimit: 2000, campaignsLimit: 5, accountsLimit: 1 },
  pro: { dmsLimit: 15000, campaignsLimit: 999, accountsLimit: 3 },
  agency: { dmsLimit: 100000, campaignsLimit: 999, accountsLimit: 10 },
};

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

router.get("/current", requireAuth, async (req: any, res) => {
  try {
    const [campaignsResult, accountsResult] = await Promise.all([
      db.select({ count: count() }).from(campaignsTable).where(eq(campaignsTable.userId, req.userId)),
      db.select({ count: count() }).from(instagramAccountsTable).where(eq(instagramAccountsTable.userId, req.userId)),
    ]);

    const plan = "free";
    const limits = PLAN_LIMITS[plan];

    res.json({
      plan,
      status: "active",
      dmsUsed: 0,
      dmsLimit: limits.dmsLimit,
      campaignsUsed: campaignsResult[0]?.count ?? 0,
      campaignsLimit: limits.campaignsLimit,
      accountsUsed: accountsResult[0]?.count ?? 0,
      accountsLimit: limits.accountsLimit,
      renewsAt: null,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { campaignsTable, instagramAccountsTable, usersTable, dmEventsTable } from "@workspace/db";
import { eq, count, and } from "drizzle-orm";

const router = Router();

export const PLAN_LIMITS = {
  free:    { dmsLimit: 100,    campaignsLimit: 1,   accountsLimit: 1  },
  starter: { dmsLimit: 2000,   campaignsLimit: 5,   accountsLimit: 1  },
  pro:     { dmsLimit: 15000,  campaignsLimit: 999, accountsLimit: 3  },
  agency:  { dmsLimit: 100000, campaignsLimit: 999, accountsLimit: 10 },
};

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  (req as any).userId = userId;
  next();
}

/** Ensure a user row exists, returning it. */
export async function ensureUserRow(userId: string): Promise<typeof usersTable.$inferSelect | null> {
  try {
    await db.execute(
      `INSERT INTO users (id, email) VALUES ('${userId}', '${userId}@placeholder.com') ON CONFLICT (id) DO NOTHING`,
    );
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    return user ?? null;
  } catch {
    return null;
  }
}

/** Returns true if the user can send more DMs this month. */
export async function checkDmLimit(userId: string): Promise<{ allowed: boolean; used: number; limit: number }> {
  const user = await ensureUserRow(userId);
  const plan = (user?.plan ?? "free") as keyof typeof PLAN_LIMITS;
  const limit = PLAN_LIMITS[plan]?.dmsLimit ?? 100;
  const used = user?.dmsUsed ?? 0;
  return { allowed: used < limit, used, limit };
}

/** Increments dms_used for a user after a successful send. */
export async function incrementDmsUsed(userId: string): Promise<void> {
  await db.execute(`UPDATE users SET dms_used = dms_used + 1, updated_at = NOW() WHERE id = '${userId}'`);
}

router.get("/current", requireAuth, async (req: any, res) => {
  try {
    const user = await ensureUserRow(req.userId);
    const plan = (user?.plan ?? "free") as keyof typeof PLAN_LIMITS;
    const limits = PLAN_LIMITS[plan];

    const [campaignsResult, accountsResult] = await Promise.all([
      db.select({ count: count() }).from(campaignsTable).where(eq(campaignsTable.userId, req.userId)),
      db.select({ count: count() }).from(instagramAccountsTable).where(eq(instagramAccountsTable.userId, req.userId)),
    ]);

    // Real DM count from dm_events (sent only)
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const dmsSentThisMonth = await db
      .select({ count: count() })
      .from(dmEventsTable)
      .where(and(eq(dmEventsTable.userId, req.userId), eq(dmEventsTable.status, "sent")));

    const dmsUsed = dmsSentThisMonth[0]?.count ?? 0;

    res.json({
      plan,
      status: "active",
      dmsUsed,
      dmsLimit: limits.dmsLimit,
      campaignsUsed: Number(campaignsResult[0]?.count ?? 0),
      campaignsLimit: limits.campaignsLimit,
      accountsUsed: Number(accountsResult[0]?.count ?? 0),
      accountsLimit: limits.accountsLimit,
      renewsAt: null,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

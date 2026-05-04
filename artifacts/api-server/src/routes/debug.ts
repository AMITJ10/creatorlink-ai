import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { commentEventsTable, dmEventsTable, webhookLogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { REQUIRED_META_PERMISSIONS } from "../lib/meta";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

function maskSecret(val: string | undefined): string {
  if (!val) return "(not set)";
  if (val.length <= 8) return "*".repeat(val.length);
  return val.slice(0, 4) + "*".repeat(val.length - 8) + val.slice(-4);
}

/**
 * GET /api/debug/info
 * Returns webhook configuration, env status, and required permissions.
 * Safe: never exposes raw secrets.
 */
router.get("/info", requireAuth, (req: any, res) => {
  const appBaseUrl = process.env.APP_BASE_URL || `https://${req.headers.host}`;
  const verifyToken = process.env.META_VERIFY_TOKEN;

  res.json({
    webhookUrl: `${appBaseUrl}/api/webhooks/instagram`,
    verifyToken: maskSecret(verifyToken),
    verifyTokenConfigured: !!verifyToken,
    graphApiVersion: process.env.META_GRAPH_API_VERSION || "v20.0",
    envStatus: {
      META_APP_ID: !!process.env.META_APP_ID,
      META_APP_SECRET: !!process.env.META_APP_SECRET,
      META_VERIFY_TOKEN: !!verifyToken,
      META_ACCESS_TOKEN: !!process.env.META_ACCESS_TOKEN,
      META_PAGE_ID: !!process.env.META_PAGE_ID,
      META_IG_ACCOUNT_ID: !!process.env.META_IG_ACCOUNT_ID,
      APP_BASE_URL: !!process.env.APP_BASE_URL,
    },
    appId: process.env.META_APP_ID || null,
    oauthStartUrl: `${appBaseUrl}/api/auth/meta/start`,
    oauthCallbackUrl: `${appBaseUrl}/api/auth/meta/callback`,
    requiredPermissions: REQUIRED_META_PERMISSIONS,
  });
});

/**
 * GET /api/debug/events?limit=20
 * Returns recent comment events and DM events for this user.
 */
router.get("/events", requireAuth, async (req: any, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  try {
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

    res.json({ commentEvents, dmEvents });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/debug/logs?limit=20
 * Returns recent raw webhook log entries.
 */
router.get("/logs", requireAuth, async (req: any, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  try {
    const logs = await db
      .select()
      .from(webhookLogsTable)
      .orderBy(desc(webhookLogsTable.receivedAt))
      .limit(limit);

    res.json({ logs });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { shortLinksTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const links = await db
      .select()
      .from(shortLinksTable)
      .where(eq(shortLinksTable.userId, req.userId));
    res.json(links);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

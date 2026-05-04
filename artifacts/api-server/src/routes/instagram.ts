import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { instagramAccountsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { ConnectInstagramAccountBody } from "@workspace/api-zod";
import { randomUUID } from "crypto";
import { encryptToken } from "../lib/crypto";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

router.get("/accounts", requireAuth, async (req: any, res) => {
  try {
    const accounts = await db
      .select({
        id: instagramAccountsTable.id,
        userId: instagramAccountsTable.userId,
        instagramAccountId: instagramAccountsTable.instagramAccountId,
        username: instagramAccountsTable.username,
        profilePicture: instagramAccountsTable.profilePicture,
        pageId: instagramAccountsTable.pageId,
        status: instagramAccountsTable.status,
        connectedAt: instagramAccountsTable.connectedAt,
      })
      .from(instagramAccountsTable)
      .where(eq(instagramAccountsTable.userId, req.userId));
    res.json(accounts);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/accounts", requireAuth, async (req: any, res) => {
  const parsed = ConnectInstagramAccountBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  try {
    const { accessToken, instagramAccountId, username, pageId, profilePicture } = parsed.data;
    const encrypted = encryptToken(accessToken);

    const [account] = await db
      .insert(instagramAccountsTable)
      .values({
        id: randomUUID(),
        userId: req.userId,
        instagramAccountId,
        username,
        profilePicture: profilePicture ?? null,
        pageId: pageId ?? null,
        accessTokenEncrypted: encrypted,
        status: "connected",
      })
      .onConflictDoUpdate({
        target: instagramAccountsTable.instagramAccountId,
        set: {
          username,
          profilePicture: profilePicture ?? null,
          pageId: pageId ?? null,
          accessTokenEncrypted: encrypted,
          status: "connected",
        },
      })
      .returning({
        id: instagramAccountsTable.id,
        userId: instagramAccountsTable.userId,
        instagramAccountId: instagramAccountsTable.instagramAccountId,
        username: instagramAccountsTable.username,
        profilePicture: instagramAccountsTable.profilePicture,
        pageId: instagramAccountsTable.pageId,
        status: instagramAccountsTable.status,
        connectedAt: instagramAccountsTable.connectedAt,
      });

    res.status(201).json(account);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/accounts/:id", requireAuth, async (req: any, res) => {
  try {
    await db
      .delete(instagramAccountsTable)
      .where(and(eq(instagramAccountsTable.id, req.params.id), eq(instagramAccountsTable.userId, req.userId)));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

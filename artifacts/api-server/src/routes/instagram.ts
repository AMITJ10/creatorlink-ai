import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { instagramAccountsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { ConnectInstagramAccountBody } from "@workspace/api-zod";
import { randomUUID, createCipheriv, createDecipheriv, randomBytes } from "crypto";

const router = Router();

const ENCRYPTION_KEY = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET.padEnd(32, "0").slice(0, 32))
  : randomBytes(32);

function encryptToken(token: string): string {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-cbc", ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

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
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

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

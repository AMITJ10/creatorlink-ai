import { Router } from "express";
import { db } from "@workspace/db";
import { shortLinksTable, clickEventsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { logger } from "../lib/logger";

const router = Router();

router.get("/:shortCode", async (req, res) => {
  const { shortCode } = req.params;

  try {
    const [link] = await db
      .select()
      .from(shortLinksTable)
      .where(eq(shortLinksTable.shortCode, shortCode));

    if (!link) {
      res.status(404).send("Link not found");
      return;
    }

    // Track click
    await db.insert(clickEventsTable).values({
      id: randomUUID(),
      shortLinkId: link.id,
      campaignId: link.campaignId ?? null,
      userAgent: req.headers["user-agent"] ?? null,
      country: req.headers["cf-ipcountry"] as string ?? null,
    });

    // Update click count
    await db.execute(
      `UPDATE short_links SET clicks = clicks + 1 WHERE id = '${link.id}'`
    );

    if (link.campaignId) {
      await db.execute(
        `UPDATE campaigns SET clicks_count = clicks_count + 1 WHERE id = '${link.campaignId}'`
      );
    }

    // Add UTM params if configured
    let destination = link.originalUrl;
    try {
      const url = new URL(destination);
      if (!url.searchParams.has("utm_source")) {
        url.searchParams.set("utm_source", "creatorlink");
        url.searchParams.set("utm_medium", "instagram_dm");
        destination = url.toString();
      }
    } catch {}

    res.redirect(302, destination);
  } catch (err) {
    logger.error({ err }, "Link redirect error");
    res.status(500).send("Error");
  }
});

export default router;

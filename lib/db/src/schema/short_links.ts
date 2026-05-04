import { pgTable, text, timestamp, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const shortLinksTable = pgTable("short_links", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id"),
  userId: text("user_id").notNull(),
  shortCode: text("short_code").notNull().unique(),
  originalUrl: text("original_url").notNull(),
  clicks: integer("clicks").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("short_links_short_code_idx").on(t.shortCode),
  index("short_links_campaign_id_idx").on(t.campaignId),
  index("short_links_user_id_idx").on(t.userId),
]);

export const insertShortLinkSchema = createInsertSchema(shortLinksTable).omit({ createdAt: true, clicks: true });
export type InsertShortLink = z.infer<typeof insertShortLinkSchema>;
export type ShortLink = typeof shortLinksTable.$inferSelect;

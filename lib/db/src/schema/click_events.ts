import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const clickEventsTable = pgTable("click_events", {
  id: text("id").primaryKey(),
  shortLinkId: text("short_link_id").notNull(),
  campaignId: text("campaign_id"),
  userAgent: text("user_agent"),
  country: text("country"),
  clickedAt: timestamp("clicked_at").notNull().defaultNow(),
}, (t) => [
  index("click_events_short_link_id_idx").on(t.shortLinkId),
  index("click_events_campaign_id_idx").on(t.campaignId),
  index("click_events_clicked_at_idx").on(t.clickedAt),
]);

export const insertClickEventSchema = createInsertSchema(clickEventsTable).omit({ clickedAt: true });
export type InsertClickEvent = z.infer<typeof insertClickEventSchema>;
export type ClickEvent = typeof clickEventsTable.$inferSelect;

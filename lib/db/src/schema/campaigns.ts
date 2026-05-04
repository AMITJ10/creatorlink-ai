import { pgTable, text, timestamp, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const campaignsTable = pgTable("campaigns", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  instagramAccountId: text("instagram_account_id"),
  name: text("name").notNull(),
  postId: text("post_id").notNull(),
  keyword: text("keyword").notNull(),
  destinationUrl: text("destination_url").notNull(),
  publicReplyText: text("public_reply_text").notNull(),
  dmMessageText: text("dm_message_text").notNull(),
  status: text("status").notNull().default("inactive"), // active, inactive
  utmParams: text("utm_params"),
  shortCode: text("short_code"),
  commentsCount: integer("comments_count").notNull().default(0),
  dmsSentCount: integer("dms_sent_count").notNull().default(0),
  clicksCount: integer("clicks_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  index("campaigns_user_id_idx").on(t.userId),
  index("campaigns_status_idx").on(t.status),
]);

export const insertCampaignSchema = createInsertSchema(campaignsTable).omit({ createdAt: true, updatedAt: true, commentsCount: true, dmsSentCount: true, clicksCount: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaignsTable.$inferSelect;

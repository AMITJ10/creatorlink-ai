import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dmEventsTable = pgTable("dm_events", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id").notNull(),
  userId: text("user_id").notNull(),
  commentEventId: text("comment_event_id").notNull(),
  recipientUserId: text("recipient_user_id"),
  recipientUsername: text("recipient_username"),
  messageText: text("message_text").notNull(),
  status: text("status").notNull().default("pending"), // pending, sent, failed, skipped_duplicate, permission_error
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("dm_events_campaign_id_idx").on(t.campaignId),
  index("dm_events_user_id_idx").on(t.userId),
  index("dm_events_status_idx").on(t.status),
  index("dm_events_created_at_idx").on(t.createdAt),
]);

export const insertDmEventSchema = createInsertSchema(dmEventsTable).omit({ createdAt: true });
export type InsertDmEvent = z.infer<typeof insertDmEventSchema>;
export type DmEvent = typeof dmEventsTable.$inferSelect;

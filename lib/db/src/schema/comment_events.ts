import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const commentEventsTable = pgTable("comment_events", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id").notNull(),
  userId: text("user_id").notNull(),
  instagramCommentId: text("instagram_comment_id").notNull().unique(),
  commenterUserId: text("commenter_user_id"),
  commenterUsername: text("commenter_username"),
  commentText: text("comment_text").notNull(),
  postId: text("post_id").notNull(),
  matchedKeyword: text("matched_keyword"),
  processedAt: timestamp("processed_at").notNull().defaultNow(),
}, (t) => [
  index("comment_events_campaign_id_idx").on(t.campaignId),
  index("comment_events_user_id_idx").on(t.userId),
  index("comment_events_instagram_comment_id_idx").on(t.instagramCommentId),
  index("comment_events_processed_at_idx").on(t.processedAt),
]);

export const insertCommentEventSchema = createInsertSchema(commentEventsTable).omit({ processedAt: true });
export type InsertCommentEvent = z.infer<typeof insertCommentEventSchema>;
export type CommentEvent = typeof commentEventsTable.$inferSelect;

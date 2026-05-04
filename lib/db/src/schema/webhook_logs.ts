import { pgTable, text, timestamp, boolean, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const webhookLogsTable = pgTable("webhook_logs", {
  id: text("id").primaryKey(),
  source: text("source").notNull().default("meta"), // meta, test
  rawPayload: jsonb("raw_payload"),
  signatureValid: boolean("signature_valid"),
  commentsFound: text("comments_found"), // count as text for compatibility
  campaignsMatched: text("campaigns_matched"),
  errorMessage: text("error_message"),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
}, (t) => [
  index("webhook_logs_received_at_idx").on(t.receivedAt),
  index("webhook_logs_source_idx").on(t.source),
]);

export const insertWebhookLogSchema = createInsertSchema(webhookLogsTable).omit({ receivedAt: true });
export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;
export type WebhookLog = typeof webhookLogsTable.$inferSelect;

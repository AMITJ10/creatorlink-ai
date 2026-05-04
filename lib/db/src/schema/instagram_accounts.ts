import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const instagramAccountsTable = pgTable("instagram_accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  instagramAccountId: text("instagram_account_id").notNull().unique(),
  username: text("username").notNull(),
  profilePicture: text("profile_picture"),
  pageId: text("page_id"),
  accessTokenEncrypted: text("access_token_encrypted").notNull(),
  tokenExpiry: timestamp("token_expiry"),
  status: text("status").notNull().default("connected"), // connected, expired, error
  connectedAt: timestamp("connected_at").notNull().defaultNow(),
}, (t) => [
  index("ig_accounts_user_id_idx").on(t.userId),
]);

export const insertInstagramAccountSchema = createInsertSchema(instagramAccountsTable).omit({ connectedAt: true });
export type InsertInstagramAccount = z.infer<typeof insertInstagramAccountSchema>;
export type InstagramAccount = typeof instagramAccountsTable.$inferSelect;

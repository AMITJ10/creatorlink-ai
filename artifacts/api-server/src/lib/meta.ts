import { logger } from "./logger";

const META_GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || "v20.0";
const BASE_URL = `https://graph.facebook.com/${META_GRAPH_API_VERSION}`;

// ── Text utilities ──────────────────────────────────────────────────────────

export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Returns true when commentText contains the keyword as a whole word
 * (case-insensitive). Also matches if the full comment IS the keyword.
 * Examples:
 *   doesKeywordMatch("LINK", "link")          → true
 *   doesKeywordMatch("please send link", "link") → true
 *   doesKeywordMatch("linking", "link")        → false  (not whole word)
 */
export function doesKeywordMatch(commentText: string, keyword: string): boolean {
  const normalizedComment = normalizeText(commentText);
  const normalizedKeyword = normalizeText(keyword);
  // Whole-word boundary match
  const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(normalizedKeyword)}(?![a-z0-9])`, "i");
  return pattern.test(normalizedComment);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ── Meta Graph API helpers ──────────────────────────────────────────────────

interface MetaApiError {
  error: {
    message: string;
    type: string;
    code: number;
    fbtrace_id?: string;
  };
}

async function metaPost(
  path: string,
  body: Record<string, string>,
  accessToken: string,
): Promise<{ success: boolean; data?: any; error?: string; code?: number }> {
  const url = `${BASE_URL}/${path}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    });

    const json = (await res.json()) as any;

    if (!res.ok || json.error) {
      const err = (json as MetaApiError).error;
      logger.error(
        { url, code: err?.code, msg: err?.message, trace: err?.fbtrace_id },
        "Meta API error",
      );
      return { success: false, error: err?.message || "Unknown Meta API error", code: err?.code };
    }

    return { success: true, data: json };
  } catch (err: any) {
    logger.error({ url, err: err.message }, "Meta API network error");
    return { success: false, error: err.message };
  }
}

/**
 * Send an Instagram private reply to a specific comment.
 * Requires: instagram_manage_messages + instagram_manage_comments
 * Endpoint: POST /{comment-id}/private_replies
 * Docs: https://developers.facebook.com/docs/instagram-api/reference/ig-comment/private_replies
 */
export async function sendInstagramPrivateReply(
  commentId: string,
  message: string,
  accessToken: string,
): Promise<{ success: boolean; error?: string; code?: number }> {
  logger.info({ commentId }, "Sending Instagram private reply");
  return metaPost(`${commentId}/private_replies`, { message }, accessToken);
}

/**
 * Post a public reply to a comment.
 * Endpoint: POST /{ig-comment-id}/replies
 * Requires: instagram_manage_comments
 */
export async function sendInstagramPublicReply(
  commentId: string,
  message: string,
  accessToken: string,
): Promise<{ success: boolean; error?: string; code?: number }> {
  logger.info({ commentId }, "Sending Instagram public reply");
  return metaPost(`${commentId}/replies`, { message }, accessToken);
}

/**
 * Send an Instagram DM via the Instagram Messaging API.
 * recipient: the Instagram-scoped user ID (IGSID) of the recipient.
 * Requires: instagram_manage_messages
 * Endpoint: POST /me/messages (using Instagram account access token)
 */
export async function sendInstagramDm(
  recipientId: string,
  message: string,
  accessToken: string,
): Promise<{ success: boolean; error?: string; messageId?: string; code?: number }> {
  logger.info({ recipientId }, "Sending Instagram DM");
  const result = await metaPost(
    "me/messages",
    {
      recipient: JSON.stringify({ id: recipientId }),
      message: JSON.stringify({ text: message }),
    },
    accessToken,
  );
  return {
    success: result.success,
    error: result.error,
    messageId: result.data?.message_id,
    code: result.code,
  };
}

/**
 * Resolve the best access token for a campaign.
 * Priority: account-specific decrypted token > META_ACCESS_TOKEN env var
 */
export function resolveAccessToken(
  encryptedToken: string | null | undefined,
  decryptFn: (enc: string) => string,
): string | null {
  if (encryptedToken) {
    try {
      return decryptFn(encryptedToken);
    } catch {
      logger.warn("Failed to decrypt stored access token, falling back to env");
    }
  }
  return process.env.META_ACCESS_TOKEN || null;
}

// Required Meta permissions (for documentation purposes)
export const REQUIRED_META_PERMISSIONS = [
  "instagram_basic",
  "instagram_manage_comments",
  "instagram_manage_messages",
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_metadata",
];

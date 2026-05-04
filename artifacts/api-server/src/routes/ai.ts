import { Router } from "express";
import { getAuth } from "@clerk/express";
import { GoogleGenAI } from "@google/genai";
import { GenerateAiCopyBody } from "@workspace/api-zod";

const router = Router();

function getGeminiClient() {
  const baseUrl = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL;
  const apiKey = process.env.AI_INTEGRATIONS_GEMINI_API_KEY;
  if (!baseUrl || !apiKey) throw new Error("Gemini not configured");
  return new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: "", baseUrl },
  });
}

function requireAuth(req: any, res: any, next: any) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  (req as any).userId = userId;
  next();
}

async function callGemini(prompt: string): Promise<string> {
  const client = getGeminiClient();
  const result = await client.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { temperature: 0.9, maxOutputTokens: 1024 },
  });
  return result.text ?? "";
}

function parseBulletList(text: string, count: number): string[] {
  const lines = text.split("\n").filter((l) => l.trim());
  const results: string[] = [];
  for (const line of lines) {
    const clean = line.replace(/^[\d\-\*\•\.]+\s*/, "").trim();
    if (clean.length > 0) results.push(clean);
    if (results.length >= count) break;
  }
  return results;
}

router.post("/generate-copy", requireAuth, async (req: any, res) => {
  const parsed = GenerateAiCopyBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  const { offerType, targetAudience, tone, linkPurpose } = parsed.data;

  const baseCtx = `Offer type: ${offerType}\nTarget audience: ${targetAudience}\nTone: ${tone}\nLink purpose: ${linkPurpose}`;
  const rules =
    "Rules: Keep messages friendly, non-spammy, human, under 250 characters. DMs must include {{first_name}} and {{link}} placeholders.";

  try {
    const [dmResponse, repliesResponse, keywordsResponse, followUpResponse] =
      await Promise.all([
        callGemini(
          `You are an expert Instagram DM copywriter.\n${baseCtx}\n${rules}\n\nWrite exactly 5 short friendly Instagram DM messages. Number them 1-5. Each must include {{first_name}} and {{link}}.`
        ),
        callGemini(
          `You are an expert Instagram copywriter.\n${baseCtx}\n${rules}\n\nWrite exactly 5 short public comment replies (under 100 chars) confirming a DM was sent. Number them 1-5.`
        ),
        callGemini(
          `You are an Instagram growth strategist.\n${baseCtx}\n\nSuggest exactly 5 single trigger keywords (like LINK, GUIDE, RECIPE) users can comment to get the DM. Return only the words, numbered 1-5.`
        ),
        callGemini(
          `You are an expert Instagram DM copywriter.\n${baseCtx}\n${rules}\n\nWrite exactly 3 short follow-up DM ideas if the first DM goes unread. Number them 1-3.`
        ),
      ]);

    res.json({
      dmMessages: parseBulletList(dmResponse, 5),
      publicReplies: parseBulletList(repliesResponse, 5),
      keywords: parseBulletList(keywordsResponse, 5)
        .map((k) => k.toUpperCase().replace(/[^A-Z0-9]/g, ""))
        .filter(Boolean),
      followUpMessages: parseBulletList(followUpResponse, 3),
    });
  } catch (err: any) {
    req.log.error(err, "AI generation failed, returning fallback copy");
    res.json({
      dmMessages: [
        `Hey {{first_name}}! Here's the ${linkPurpose} you asked for: {{link}}`,
        `Hi {{first_name}}, thanks for your interest! Here's your ${offerType} link: {{link}}`,
        `{{first_name}}! Here it is — ${linkPurpose}: {{link}} Let me know if you have questions!`,
        `Hey {{first_name}} — sending over the ${linkPurpose} now: {{link}}`,
        `Hi {{first_name}}! As promised, here's your ${offerType} link: {{link}} Enjoy!`,
      ],
      publicReplies: [
        "Check your DMs! Sent",
        "Sent! Check your inbox",
        "DM sent! Check your messages",
        "Just sent it to your DMs!",
        "Sent! Let me know if you got it",
      ],
      keywords: ["LINK", "GUIDE", "RECIPE", "PRICE", "INFO"],
      followUpMessages: [
        `Hey {{first_name}}, just following up on the ${linkPurpose} I sent: {{link}}`,
        `{{first_name}}, did you get the ${offerType} link? Here it is again: {{link}}`,
        `Checking in {{first_name}} — here's the ${linkPurpose} in case you missed it: {{link}}`,
      ],
    });
  }
});

export default router;

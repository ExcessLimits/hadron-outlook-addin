import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import Anthropic from "@anthropic-ai/sdk";
import { ANALYZE_EMAIL_SYSTEM_PROMPT } from "../lib/ai-prompts.js";
import type { AnalyzeEmailRequest, AnalyzeEmailResponse } from "../../../shared/types.js";
import { getToken } from "../lib/token-store.js";

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  if (!userId) {
    return { status: 400, jsonBody: { error: "userId is required" } };
  }

  // Verify user is authenticated
  const token = await getToken(userId);
  if (!token) {
    return { status: 401, jsonBody: { error: "Not authenticated" } };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    context.error("ANTHROPIC_API_KEY not configured");
    return { status: 500, jsonBody: { error: "AI service not configured" } };
  }

  let body: AnalyzeEmailRequest;
  try {
    body = (await request.json()) as AnalyzeEmailRequest;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid request body" } };
  }

  const userPrompt = `Sender: ${body.sender_name} <${body.sender_email}>
Recipients: ${body.recipients.map((r) => `${r.name} <${r.email}>`).join(", ")}
Subject: ${body.subject}
Body: ${body.body_preview}`;

  try {
    const client = new Anthropic({ apiKey });
    const message = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 500,
      system: ANALYZE_EMAIL_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const text = message.content[0].type === "text" ? message.content[0].text : "{}";
    const clean = text.replace(/```json|```/g, "").trim();
    const analysis: AnalyzeEmailResponse = JSON.parse(clean);

    return { jsonBody: analysis };
  } catch (err) {
    context.error(`AI analysis error: ${err}`);
    // Graceful fallback — never block the user
    const fallback: AnalyzeEmailResponse = {
      primary_company: null,
      primary_contact: body.sender_name || null,
      company_type: "Unknown",
      program_hint: null,
      email_summary: `Email from ${body.sender_email} re: ${body.subject}`,
      confidence: "low",
    };
    return { jsonBody: fallback };
  }
}

app.http("analyze-email", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "analyze-email",
  handler,
});

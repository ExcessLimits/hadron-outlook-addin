import { AIRecommendation, EmailContext, MondayItem, SearchResult, BOARD_CONFIGS, BoardType } from "../types";

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

/**
 * Analyzes an email and returns structured recommendations for Monday.com CRM actions.
 */
export async function analyzeEmail(
  apiKey: string,
  email: EmailContext,
  existingResults: MondayItem[]
): Promise<AIRecommendation> {
  const boardList = BOARD_CONFIGS.map((b) => `- ${b.type}: ${b.name}`).join("\n");

  const existingSummary =
    existingResults.length > 0
      ? existingResults.map((r) => `- "${r.name}" (Board: ${r.board.name})`).join("\n")
      : "No existing records found.";

  const prompt = `You are a CRM assistant for Hadron Insurance Group, a delegated authority insurer (fronting company). 
Your job is to analyze an inbound email and recommend CRM actions in Monday.com.

Hadron's CRM boards:
${boardList}

Key context:
- MGAs (Managing General Agents) are companies that submit insurance programs for consideration
- Programs are specific insurance programs (e.g. "Tech E&O Program", "Cyber Liability Program")  
- Contacts are individual people (underwriters, brokers, MGA staff)
- Reinsurers and Reinsurance Brokers are reinsurance market participants
- TPAs (Third Party Administrators) handle claims administration

Email to analyze:
From: ${email.senderName} <${email.senderEmail}> (domain: ${email.senderDomain})
Subject: ${email.subject}
Date: ${email.dateTime}
To/CC: ${email.recipients.join(", ")}

Body preview:
${email.bodyPreview}

Existing Monday.com records that might be relevant:
${existingSummary}

Respond ONLY with a valid JSON object (no markdown, no backticks) with this exact structure:
{
  "suggestedBoards": ["contacts", "mgas"],
  "extractedCompanyName": "Acme MGA" or null,
  "extractedPersonName": "John Smith" or null,
  "extractedEmail": "john@acmemga.com" or null,
  "emailSummary": "2-3 sentence summary of the email suitable for a CRM update log",
  "suggestedUpdateText": "Ready-to-post update text for the CRM record (1-2 sentences, professional tone)",
  "confidence": "high" | "medium" | "low",
  "reasoning": "Brief explanation of your recommendations"
}

Only include board types that are actually relevant to this email.`;

  try {
    const response = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.content?.[0]?.text || "{}";

    // Strip any accidental markdown fences
    const clean = text.replace(/```json|```/g, "").trim();
    return JSON.parse(clean) as AIRecommendation;
  } catch (err) {
    console.error("AI analysis error:", err);
    // Return a sensible fallback
    return {
      suggestedBoards: ["contacts"],
      extractedCompanyName: null,
      extractedPersonName: email.senderName || null,
      extractedEmail: email.senderEmail || null,
      emailSummary: `Email from ${email.senderEmail} regarding: ${email.subject}`,
      suggestedUpdateText: `Email received from ${email.senderEmail} re: ${email.subject}`,
      confidence: "low",
      reasoning: "AI analysis unavailable — using email metadata as fallback.",
    };
  }
}

/**
 * Score and rank existing Monday.com records against an AI recommendation.
 * Returns results sorted by relevance.
 */
export function rankSearchResults(
  items: MondayItem[],
  recommendation: AIRecommendation,
  email: EmailContext
): SearchResult[] {
  const results: SearchResult[] = items.map((item) => {
    let confidence = 0;
    const reasons: string[] = [];

    const nameLower = item.name.toLowerCase();
    const domain = email.senderDomain.toLowerCase();
    const companyName = (recommendation.extractedCompanyName || "").toLowerCase();
    const personName = (recommendation.extractedPersonName || "").toLowerCase();

    // Name match against company
    if (companyName && nameLower.includes(companyName)) {
      confidence += 0.5;
      reasons.push(`Name matches "${recommendation.extractedCompanyName}"`);
    } else if (companyName && companyName.split(" ").some((w) => w.length > 3 && nameLower.includes(w))) {
      confidence += 0.25;
      reasons.push("Partial name match");
    }

    // Name match against person
    if (personName && nameLower.includes(personName.split(" ")[0])) {
      confidence += 0.4;
      reasons.push(`Name matches "${recommendation.extractedPersonName}"`);
    }

    // Domain match against any column value
    const allColumnText = item.column_values.map((c) => c.text || "").join(" ").toLowerCase();
    if (domain && allColumnText.includes(domain)) {
      confidence += 0.3;
      reasons.push(`Email domain "${domain}" found in record`);
    }

    // Email match
    if (email.senderEmail && allColumnText.includes(email.senderEmail.toLowerCase())) {
      confidence += 0.5;
      reasons.push("Exact email match");
    }

    const boardConfig = BOARD_CONFIGS.find((b) => b.id === item.board.id);
    const boardType = boardConfig?.type || ("contacts" as BoardType);
    const isSuggestedBoard = recommendation.suggestedBoards.includes(boardType);
    if (isSuggestedBoard) {
      confidence += 0.1;
    }

    return {
      item,
      boardType,
      boardName: item.board.name,
      confidence: Math.min(confidence, 1),
      matchReason: reasons.length > 0 ? reasons.join(", ") : "Potential match",
    };
  });

  return results.filter((r) => r.confidence > 0).sort((a, b) => b.confidence - a.confidence);
}

import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getToken } from "../lib/token-store.js";
import { mondayQuery, getBoardIdsForSection } from "../lib/monday-client.js";
import type { SearchCrmRequest, SearchCrmResponse, CrmSearchResult } from "../../../shared/types.js";

const BOARD_NAMES: Record<string, string> = {
  programs: "Programs",
  contacts: "Contacts",
  mgas: "MGAs",
  reinsurers: "Reinsurers",
  reinsurance_brokers: "Reinsurance Brokers",
  tpas: "TPAs",
};

interface MondayItem {
  id: string;
  name: string;
  board: { id: string; name: string };
  column_values: Array<{ id: string; text: string; value: string; type: string }>;
}

interface ItemsPageResult {
  items_page?: { items: MondayItem[] };
  boards?: Array<{ items_page?: { items: MondayItem[] } }>;
}

async function searchBoard(
  token: string,
  boardId: string,
  query: string
): Promise<MondayItem[]> {
  // Monday.com query_params uses inline syntax — variables not supported inside it
  const escapedQuery = query.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const gql = `
    query {
      boards(ids: [${boardId}]) {
        items_page(
          limit: 15
          query_params: {
            rules: [{ column_id: "name", compare_value: ["${escapedQuery}"], operator: contains_text }]
          }
        ) {
          items {
            id
            name
            board { id name }
            column_values { id text value type }
          }
        }
      }
    }
  `;

  const data = (await mondayQuery(token, gql)) as ItemsPageResult;
  return data?.boards?.[0]?.items_page?.items || [];
}

function scoreResult(
  item: MondayItem,
  req: SearchCrmRequest,
  boardType: string
): { confidence: "high" | "medium" | "low"; score: number; reason: string } {
  // If this is a user search override, return medium confidence
  if (req.search_override) {
    return { confidence: "medium", score: 0.5, reason: "Manual search match" };
  }

  let score = 0;
  const reasons: string[] = [];
  const allColumnText = item.column_values.map((c) => c.text || "").join(" ").toLowerCase();

  // Priority 1: Sender email exact match
  if (req.sender_email && allColumnText.includes(req.sender_email.toLowerCase())) {
    score += 1.0;
    reasons.push("Sender email exact match");
  }

  // Priority 2: Recipient email exact match
  for (const recipient of req.recipients) {
    if (allColumnText.includes(recipient.toLowerCase())) {
      score += 0.8;
      reasons.push("Recipient email match");
      break;
    }
  }

  // Priority 3: Sender domain match
  if (req.sender_domain && allColumnText.includes(req.sender_domain.toLowerCase())) {
    score += 0.6;
    reasons.push("Domain match");
  }

  // Priority 4: AI company name fuzzy match
  if (req.company_name) {
    const companyLower = req.company_name.toLowerCase();
    const nameLower = item.name.toLowerCase();
    if (nameLower.includes(companyLower) || companyLower.includes(nameLower)) {
      score += 0.5;
      reasons.push("Company name match");
    } else {
      // Partial word match
      const words = companyLower.split(/\s+/).filter((w) => w.length > 3);
      if (words.some((w) => nameLower.includes(w))) {
        score += 0.3;
        reasons.push("Partial company name match");
      }
    }
  }

  // Priority 5: AI contact name fuzzy match
  if (req.contact_name) {
    const contactLower = req.contact_name.toLowerCase();
    const nameLower = item.name.toLowerCase();
    if (nameLower.includes(contactLower) || contactLower.includes(nameLower)) {
      score += 0.4;
      reasons.push("Contact name match");
    } else {
      const firstName = contactLower.split(" ")[0];
      if (firstName.length > 2 && nameLower.includes(firstName)) {
        score += 0.2;
        reasons.push("Partial contact name match");
      }
    }
  }

  let confidence: "high" | "medium" | "low";
  if (score >= 0.8) confidence = "high";
  else if (score >= 0.4) confidence = "medium";
  else confidence = "low";

  return {
    confidence,
    score,
    reason: reasons.length > 0 ? reasons.join(", ") : "Potential match",
  };
}

function isStrategicProspect(item: MondayItem): boolean {
  const stageCol = item.column_values.find(
    (c) => c.id === "status" || c.id === "pipeline_stage" || c.text?.match(/Active Prospect|Triage/i)
  );
  if (!stageCol) return false;
  const text = (stageCol.text || "").toLowerCase();
  return text.includes("active prospect") || text.includes("triage");
}

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  if (!userId) {
    return { status: 400, jsonBody: { error: "userId is required" } };
  }

  const token = await getToken(userId);
  if (!token) {
    return { status: 401, jsonBody: { error: "Not authenticated" } };
  }

  let body: SearchCrmRequest;
  try {
    body = (await request.json()) as SearchCrmRequest;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid request body" } };
  }

  const boardMap = getBoardIdsForSection(body.section);
  const searchQuery = body.search_override || body.company_name || body.contact_name || body.sender_domain?.split(".")[0] || "";

  if (!searchQuery) {
    return { jsonBody: { results: [], auto_selected: null } satisfies SearchCrmResponse };
  }

  try {
    // Search all boards for this section in parallel
    const searchPromises = Object.entries(boardMap).map(async ([boardType, boardId]) => {
      if (!boardId) return [];
      const items = await searchBoard(token, boardId, searchQuery);
      return items.map((item): CrmSearchResult => {
        const { confidence, score, reason } = scoreResult(item, body, boardType);
        return {
          item_id: item.id,
          item_name: item.name,
          board_id: item.board.id,
          board_name: BOARD_NAMES[boardType] || item.board.name,
          board_type: boardType as CrmSearchResult["board_type"],
          pipeline_stage: boardType === "programs"
            ? item.column_values.find((c) => c.id === "status" || c.id === "pipeline_stage")?.text
            : undefined,
          is_strategic_prospect: boardType === "programs" && isStrategicProspect(item),
          confidence,
          match_reason: reason,
          monday_url: `https://monday.com/boards/${item.board.id}/pulses/${item.id}`,
        };
      });
    });

    const allResults = (await Promise.all(searchPromises)).flat();

    // Sort by confidence (high > medium > low)
    const confOrder = { high: 3, medium: 2, low: 1 };
    allResults.sort((a, b) => confOrder[b.confidence] - confOrder[a.confidence]);

    // Auto-select if single unambiguous high-confidence match
    let autoSelected: CrmSearchResult | null = null;
    const highConf = allResults.filter((r) => r.confidence === "high");
    if (highConf.length === 1 && !body.search_override) {
      autoSelected = highConf[0];
    }

    const response: SearchCrmResponse = { results: allResults, auto_selected: autoSelected };
    return { jsonBody: response };
  } catch (err) {
    context.error(`CRM search error: ${err}`);
    return { status: 500, jsonBody: { error: "Search failed" } };
  }
}

app.http("search-crm", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "search-crm",
  handler,
});

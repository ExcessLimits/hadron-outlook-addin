export type BoardType =
  | "programs"
  | "contacts"
  | "mgas"
  | "reinsurers"
  | "reinsurance_brokers"
  | "tpas";

export interface BoardConfig {
  id: string;
  name: string;
  type: BoardType;
  emoji: string;
}

// ─── TODO: Replace all id values with your actual Monday.com board IDs ───────
// Find them: Monday.com board → URL → /boards/{ID}
export const BOARD_CONFIGS: BoardConfig[] = [
  { id: "5308002153",            name: "Programs",             type: "programs",             emoji: "📋" },
  { id: "5308002160",            name: "Contacts",             type: "contacts",             emoji: "👤" },
  { id: "7074088745",                name: "MGAs",                 type: "mgas",                 emoji: "🏢" },
  { id: "6208329799",          name: "Reinsurers",           type: "reinsurers",           emoji: "🔄" },
  { id: "7074179587", name: "Reinsurance Brokers",  type: "reinsurance_brokers",  emoji: "🤝" },
  { id: "7074175350",               name: "TPAs",                 type: "tpas",                 emoji: "⚙️" },
];

export interface MondayColumnValue {
  id: string;
  text: string;
  value: string;
  type: string;
}

export interface MondayItem {
  id: string;
  name: string;
  board: { id: string; name: string };
  column_values: MondayColumnValue[];
}

export interface SearchResult {
  item: MondayItem;
  boardType: BoardType;
  boardName: string;
  confidence: number; // 0–1
  matchReason: string;
}

export interface EmailContext {
  senderName: string;
  senderEmail: string;
  senderDomain: string;
  subject: string;
  bodyPreview: string; // first ~500 chars
  dateTime: string;
  recipients: string[];
  messageId: string;
}

export interface AIRecommendation {
  suggestedBoards: BoardType[];
  extractedCompanyName: string | null;
  extractedPersonName: string | null;
  extractedEmail: string | null;
  emailSummary: string;
  suggestedUpdateText: string;
  confidence: "high" | "medium" | "low";
  reasoning: string;
}

export interface AddinSettings {
  mondayApiToken: string;
  anthropicApiKey: string;
}

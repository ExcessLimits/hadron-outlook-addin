// ─── Board Classification ─────────────────────────────────────────────────────
export type BoardType = "programs" | "contacts" | "mgas" | "reinsurers" | "reinsurance_brokers" | "tpas";
export type SectionType = "program" | "contact" | "company";

export interface BoardDisplayConfig {
  type: BoardType;
  name: string;
  section: SectionType;
  emoji: string;
}

export const BOARD_DISPLAY_CONFIGS: BoardDisplayConfig[] = [
  { type: "programs", name: "Programs", section: "program", emoji: "\u{1F4CB}" },
  { type: "contacts", name: "Contacts", section: "contact", emoji: "\u{1F464}" },
  { type: "mgas", name: "MGAs", section: "company", emoji: "\u{1F3E2}" },
  { type: "reinsurers", name: "Reinsurers", section: "company", emoji: "\u{1F3E2}" },
  { type: "reinsurance_brokers", name: "Reinsurance Brokers", section: "company", emoji: "\u{1F3E2}" },
  { type: "tpas", name: "TPAs", section: "company", emoji: "\u{1F3E2}" },
];

// ─── Email Context ────────────────────────────────────────────────────────────
export interface Recipient {
  email: string;
  name: string;
}

export interface EmailContext {
  senderEmail: string;
  senderName: string;
  senderDomain: string;
  recipients: Recipient[];
  subject: string;
  bodyPreview: string;
  dateTime: string;
  messageId: string;
}

// ─── AI Analysis ──────────────────────────────────────────────────────────────
export interface AnalyzeEmailRequest {
  sender_email: string;
  sender_name: string;
  recipients: Recipient[];
  subject: string;
  body_preview: string;
}

export interface AnalyzeEmailResponse {
  primary_company: string | null;
  primary_contact: string | null;
  company_type: "MGA" | "Reinsurer" | "Reinsurance Broker" | "TPA" | "Unknown";
  program_hint: string | null;
  email_summary: string;
  confidence: "high" | "medium" | "low";
}

// ─── CRM Search ───────────────────────────────────────────────────────────────
export interface SearchCrmRequest {
  sender_email: string;
  sender_domain: string;
  recipients: string[];
  company_name: string | null;
  contact_name: string | null;
  program_hint: string | null;
  search_override: string | null;
  section: SectionType;
}

export interface CrmSearchResult {
  item_id: string;
  item_name: string;
  board_id: string;
  board_name: string;
  board_type: BoardType;
  pipeline_stage?: string;
  is_strategic_prospect: boolean;
  confidence: "high" | "medium" | "low";
  match_reason: string;
  monday_url: string;
}

export interface SearchCrmResponse {
  results: CrmSearchResult[];
  auto_selected: CrmSearchResult | null;
}

// ─── Last Update ──────────────────────────────────────────────────────────────
export interface LastUpdateResponse {
  update: {
    body: string;
    created_at: string;
    creator_name: string;
  } | null;
}

// ─── Log Email ────────────────────────────────────────────────────────────────
export interface LogEmailRequest {
  item_id: string;
  note: string;
}

export interface LogEmailResponse {
  success: boolean;
  update_id?: string;
}

// ─── Create Record ────────────────────────────────────────────────────────────
export interface CreateRecordRequest {
  board_type: BoardType;
  item_name: string;
  note?: string;
}

export interface CreateRecordResponse {
  success: boolean;
  item_id?: string;
  item_name?: string;
  board_name?: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface AuthStatus {
  authenticated: boolean;
  user_name?: string;
}

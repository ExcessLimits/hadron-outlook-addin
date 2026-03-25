import type {
  AnalyzeEmailRequest,
  AnalyzeEmailResponse,
  SearchCrmRequest,
  SearchCrmResponse,
  LastUpdateResponse,
  LogEmailRequest,
  LogEmailResponse,
  CreateRecordRequest,
  CreateRecordResponse,
  AuthStatus,
  SectionType,
  Recipient,
} from "../../shared/types";

declare const API_BASE_URL: string;

const BASE = typeof API_BASE_URL !== "undefined" ? API_BASE_URL : "http://localhost:7071/api";

let _userId: string = "";

export function setUserId(id: string) {
  _userId = id;
}

export function getUserId(): string {
  return _userId;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const separator = path.includes("?") ? "&" : "?";
  const url = `${BASE}/${path}${separator}userId=${encodeURIComponent(_userId)}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (response.status === 401) {
    throw new AuthError("Not authenticated — please reconnect to Monday.com");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `API error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export async function checkAuthStatus(): Promise<AuthStatus> {
  return apiFetch<AuthStatus>("monday-auth/status");
}

export async function getAuthUrl(): Promise<string> {
  const result = await apiFetch<{ authUrl: string }>("monday-auth/start");
  return result.authUrl;
}

export async function disconnectMonday(): Promise<void> {
  await apiFetch<AuthStatus>("monday-auth/disconnect", { method: "POST" });
}

// ─── AI Analysis ──────────────────────────────────────────────────────────────

export async function analyzeEmail(
  senderEmail: string,
  senderName: string,
  recipients: Recipient[],
  subject: string,
  bodyPreview: string
): Promise<AnalyzeEmailResponse> {
  const payload: AnalyzeEmailRequest = {
    sender_email: senderEmail,
    sender_name: senderName,
    recipients,
    subject,
    body_preview: bodyPreview,
  };
  return apiFetch<AnalyzeEmailResponse>("analyze-email", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ─── CRM Search ───────────────────────────────────────────────────────────────

export async function searchCrm(
  section: SectionType,
  params: {
    senderEmail: string;
    senderDomain: string;
    recipients: string[];
    companyName: string | null;
    contactName: string | null;
    programHint: string | null;
    searchOverride?: string | null;
  }
): Promise<SearchCrmResponse> {
  const payload: SearchCrmRequest = {
    sender_email: params.senderEmail,
    sender_domain: params.senderDomain,
    recipients: params.recipients,
    company_name: params.companyName,
    contact_name: params.contactName,
    program_hint: params.programHint,
    search_override: params.searchOverride || null,
    section,
  };
  return apiFetch<SearchCrmResponse>("search-crm", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ─── Item Actions ─────────────────────────────────────────────────────────────

export async function getLastUpdate(itemId: string): Promise<LastUpdateResponse> {
  return apiFetch<LastUpdateResponse>(`get-last-update?item_id=${encodeURIComponent(itemId)}`);
}

export async function logEmail(itemId: string, note: string): Promise<LogEmailResponse> {
  const payload: LogEmailRequest = { item_id: itemId, note };
  return apiFetch<LogEmailResponse>("log-email", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createRecord(
  boardType: string,
  itemName: string,
  note?: string
): Promise<CreateRecordResponse> {
  const payload: CreateRecordRequest = {
    board_type: boardType as CreateRecordRequest["board_type"],
    item_name: itemName,
    note,
  };
  return apiFetch<CreateRecordResponse>("create-record", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

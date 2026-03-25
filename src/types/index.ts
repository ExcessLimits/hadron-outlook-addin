// Re-export all shared types for frontend use
export type {
  BoardType,
  SectionType,
  BoardDisplayConfig,
  EmailContext,
  Recipient,
  AnalyzeEmailRequest,
  AnalyzeEmailResponse,
  SearchCrmRequest,
  SearchCrmResponse,
  CrmSearchResult,
  LastUpdateResponse,
  LogEmailRequest,
  LogEmailResponse,
  CreateRecordRequest,
  CreateRecordResponse,
  AuthStatus,
} from "../../shared/types";

export { BOARD_DISPLAY_CONFIGS } from "../../shared/types";

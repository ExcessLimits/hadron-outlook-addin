import React, { useEffect, useState, useCallback } from "react";
import type {
  EmailContext,
  AnalyzeEmailResponse,
  CrmSearchResult,
  SearchCrmResponse,
  SectionType,
} from "../types";
import { getCurrentEmailContext, getUserIdentity } from "../services/outlook";
import * as api from "../services/api";
import { S, colors } from "../styles/theme";
import AuthGate from "../components/AuthGate";
import Header from "../components/Header";
import SearchSection from "../components/SearchSection";
import CreateRecordPanel from "../components/CreateRecordPanel";
import ErrorBanner from "../components/ErrorBanner";
import LoadingSpinner from "../components/LoadingSpinner";

type View = "loading" | "results" | "create" | "success" | "settings" | "idle";

interface SectionState {
  results: CrmSearchResult[];
  autoSelected: CrmSearchResult | null;
  isLoading: boolean;
  error: string | null;
}

const emptySectionState: SectionState = {
  results: [],
  autoSelected: null,
  isLoading: false,
  error: null,
};

export default function App() {
  const [view, setView] = useState<View>("loading");
  const [email, setEmail] = useState<EmailContext | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzeEmailResponse | null>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  // Independent section states
  const [programSection, setProgramSection] = useState<SectionState>(emptySectionState);
  const [contactSection, setContactSection] = useState<SectionState>(emptySectionState);
  const [companySection, setCompanySection] = useState<SectionState>(emptySectionState);

  // ─── Main Flow: email read → AI analysis → parallel section searches ────────
  const runAnalysis = useCallback(async () => {
    setView("loading");
    setGlobalError(null);
    setShowCreate(false);
    setProgramSection({ ...emptySectionState, isLoading: true });
    setContactSection({ ...emptySectionState, isLoading: true });
    setCompanySection({ ...emptySectionState, isLoading: true });

    try {
      // 1. Read email
      const ctx = await getCurrentEmailContext();
      setEmail(ctx);

      if (!ctx.senderEmail && !ctx.subject) {
        setView("idle");
        return;
      }

      setView("results");

      // 2. Start section searches immediately with raw email data (for speed)
      const rawParams = {
        senderEmail: ctx.senderEmail,
        senderDomain: ctx.senderDomain,
        recipients: ctx.recipients.map((r) => r.email),
        companyName: null as string | null,
        contactName: null as string | null,
        programHint: null as string | null,
      };

      searchSection("program", rawParams, setProgramSection);
      searchSection("contact", rawParams, setContactSection);
      searchSection("company", rawParams, setCompanySection);

      // 3. AI analysis runs in parallel — if it returns enriched data, re-search
      try {
        const aiResult = await api.analyzeEmail(
          ctx.senderEmail,
          ctx.senderName,
          ctx.recipients,
          ctx.subject,
          ctx.bodyPreview
        );
        setAnalysis(aiResult);

        // If AI extracted useful signals, re-search with enriched params
        if (aiResult.primary_company || aiResult.primary_contact || aiResult.program_hint) {
          const enrichedParams = {
            ...rawParams,
            companyName: aiResult.primary_company,
            contactName: aiResult.primary_contact,
            programHint: aiResult.program_hint,
          };
          searchSection("program", enrichedParams, setProgramSection);
          searchSection("contact", enrichedParams, setContactSection);
          searchSection("company", enrichedParams, setCompanySection);
        }
      } catch (err) {
        console.error("AI analysis failed, proceeding with email data only:", err);
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : "Failed to read email");
      setView("results");
      setProgramSection(emptySectionState);
      setContactSection(emptySectionState);
      setCompanySection(emptySectionState);
    }
  }, []);

  async function searchSection(
    section: SectionType,
    params: {
      senderEmail: string;
      senderDomain: string;
      recipients: string[];
      companyName: string | null;
      contactName: string | null;
      programHint: string | null;
      searchOverride?: string | null;
    },
    setState: React.Dispatch<React.SetStateAction<SectionState>>
  ) {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      const response: SearchCrmResponse = await api.searchCrm(section, params);
      setState({
        results: response.results,
        autoSelected: response.auto_selected,
        isLoading: false,
        error: null,
      });
    } catch (err) {
      setState({
        results: [],
        autoSelected: null,
        isLoading: false,
        error: err instanceof Error ? err.message : "Search failed",
      });
    }
  }

  function handleSectionSearch(section: SectionType, query: string) {
    if (!email) return;
    const params = {
      senderEmail: email.senderEmail,
      senderDomain: email.senderDomain,
      recipients: email.recipients.map((r) => r.email),
      companyName: analysis?.primary_company || null,
      contactName: analysis?.primary_contact || null,
      programHint: analysis?.program_hint || null,
      searchOverride: query,
    };

    const setterMap: Record<SectionType, React.Dispatch<React.SetStateAction<SectionState>>> = {
      program: setProgramSection,
      contact: setContactSection,
      company: setCompanySection,
    };

    searchSection(section, params, setterMap[section]);
  }

  function handleEmailLogged(itemName: string, boardName: string) {
    setSuccessMsg(`Logged to "${itemName}" in ${boardName}.`);
    setView("success");
  }

  // ─── Boot ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    const userId = getUserIdentity();
    api.setUserId(userId);
  }, []);

  // ─── Render ─────────────────────────────────────────────────────────────────
  const aiSummary = analysis?.email_summary || "";

  return (
    <div style={S.container}>
      <AuthGate>
        {({ userName, onDisconnect }) => (
          <>
            <Header
              email={email}
              aiSummary={aiSummary}
              onSettingsClick={() => setShowSettings(!showSettings)}
            />

            {globalError && <ErrorBanner message={globalError} onRetry={runAnalysis} />}

            {/* Settings panel */}
            {showSettings && (
              <div style={{ ...S.inlinePanel, marginBottom: 12 }}>
                <div style={{ fontSize: 12, marginBottom: 8 }}>
                  Connected as: <strong>{userName || "Monday.com user"}</strong>
                </div>
                <button
                  style={{ ...S.btn("secondary"), fontSize: 12 }}
                  onClick={async () => {
                    await onDisconnect();
                    setShowSettings(false);
                  }}
                >
                  Disconnect Monday.com
                </button>
              </div>
            )}

            {/* Idle state */}
            {view === "idle" && (
              <div style={{ textAlign: "center", padding: "40px 0", color: colors.textSecondary }}>
                Select an email to begin.
              </div>
            )}

            {/* Loading state */}
            {view === "loading" && (
              <LoadingSpinner message="Reading email..." />
            )}

            {/* Success state */}
            {view === "success" && (
              <div style={{ textAlign: "center", padding: 24 }}>
                <div style={{ fontSize: 24, marginBottom: 8, color: colors.successText }}>&#10003;</div>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>{successMsg}</div>
                <button style={{ ...S.btn("primary"), marginTop: 12 }} onClick={runAnalysis}>
                  Analyze New Email
                </button>
              </div>
            )}

            {/* Create record panel */}
            {showCreate && email && (
              <CreateRecordPanel
                email={email}
                aiSummary={aiSummary}
                suggestedBoardType={analysis?.company_type === "MGA" ? "mgas"
                  : analysis?.company_type === "Reinsurer" ? "reinsurers"
                  : analysis?.company_type === "Reinsurance Broker" ? "reinsurance_brokers"
                  : analysis?.company_type === "TPA" ? "tpas"
                  : undefined}
                suggestedName={analysis?.primary_company || analysis?.primary_contact || ""}
                onSuccess={handleEmailLogged}
                onCancel={() => setShowCreate(false)}
              />
            )}

            {/* Three sections */}
            {view === "results" && !showCreate && email && (
              <div>
                <SearchSection
                  title="Program"
                  emoji={"\u{1F4CB}"}
                  sectionType="program"
                  results={programSection.results}
                  autoSelected={programSection.autoSelected}
                  isLoading={programSection.isLoading}
                  error={programSection.error}
                  email={email}
                  aiSummary={aiSummary}
                  onSearch={(q) => handleSectionSearch("program", q)}
                  onEmailLogged={handleEmailLogged}
                />

                <SearchSection
                  title="Contact"
                  emoji={"\u{1F464}"}
                  sectionType="contact"
                  results={contactSection.results}
                  autoSelected={contactSection.autoSelected}
                  isLoading={contactSection.isLoading}
                  error={contactSection.error}
                  email={email}
                  aiSummary={aiSummary}
                  onSearch={(q) => handleSectionSearch("contact", q)}
                  onEmailLogged={handleEmailLogged}
                />

                <SearchSection
                  title="Company"
                  emoji={"\u{1F3E2}"}
                  sectionType="company"
                  results={companySection.results}
                  autoSelected={companySection.autoSelected}
                  isLoading={companySection.isLoading}
                  error={companySection.error}
                  email={email}
                  aiSummary={aiSummary}
                  onSearch={(q) => handleSectionSearch("company", q)}
                  onEmailLogged={handleEmailLogged}
                />

                <div style={{ marginTop: 8, borderTop: `1px solid ${colors.border}`, paddingTop: 12 }}>
                  <button style={S.btn("ghost")} onClick={() => setShowCreate(true)}>
                    + Create new record
                  </button>
                </div>
              </div>
            )}

            {/* Trigger analysis on first authenticated render */}
            <AnalysisTrigger onMount={runAnalysis} />
          </>
        )}
      </AuthGate>
    </div>
  );
}

// Small helper to trigger analysis once auth is confirmed
function AnalysisTrigger({ onMount }: { onMount: () => void }) {
  const [triggered, setTriggered] = useState(false);
  useEffect(() => {
    if (!triggered) {
      setTriggered(true);
      onMount();
    }
  }, []);
  return null;
}

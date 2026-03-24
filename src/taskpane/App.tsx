import React, { useEffect, useState, useCallback } from "react";
import { EmailContext, AIRecommendation, SearchResult, AddinSettings, BOARD_CONFIGS } from "../types";
import { getCurrentEmailContext } from "../services/outlook";
import { searchAllBoards, logEmailToItem, createItem } from "../services/monday";
import { analyzeEmail, rankSearchResults } from "../services/ai";
import { loadSettings, saveSettings, hasRequiredSettings } from "../services/settings";

// ─── Views ────────────────────────────────────────────────────────────────────
type View = "loading" | "settings" | "results" | "create" | "log_confirm" | "success";

// ─── Styles ──────────────────────────────────────────────────────────────────
const S = {
  container: { fontFamily: "'Segoe UI', system-ui, sans-serif", fontSize: 13, color: "#1a1a2e", padding: "12px 14px", minHeight: "100vh", background: "#f8f9fa" } as React.CSSProperties,
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, paddingBottom: 10, borderBottom: "2px solid #02473b" } as React.CSSProperties,
  logo: { fontWeight: 700, fontSize: 15, color: "#02473b", letterSpacing: -0.3 } as React.CSSProperties,
  settingsBtn: { background: "none", border: "none", cursor: "pointer", color: "#6b7280", fontSize: 16, padding: 0 } as React.CSSProperties,
  sectionLabel: { fontWeight: 600, fontSize: 11, letterSpacing: 0.5, textTransform: "uppercase" as const, color: "#6b7280", marginBottom: 6 },
  card: { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, marginBottom: 8 } as React.CSSProperties,
  cardHighlight: { background: "#fff", border: "2px solid #02473b", borderRadius: 8, padding: 12, marginBottom: 8 } as React.CSSProperties,
  pill: (color: string) => ({ display: "inline-block", background: color, borderRadius: 12, padding: "2px 8px", fontSize: 11, fontWeight: 600, color: "#fff" } as React.CSSProperties),
  btn: (variant: "primary" | "secondary" | "ghost") => ({
    padding: "8px 14px", borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: "pointer", border: "none",
    ...(variant === "primary" ? { background: "#02473b", color: "#fff" } : {}),
    ...(variant === "secondary" ? { background: "#e5e7eb", color: "#1a1a2e" } : {}),
    ...(variant === "ghost" ? { background: "none", color: "#02473b", textDecoration: "underline" } : {}),
  } as React.CSSProperties),
  input: { width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13, boxSizing: "border-box" as const, marginBottom: 8 },
  label: { display: "block", fontWeight: 600, fontSize: 12, marginBottom: 3, color: "#374151" } as React.CSSProperties,
  row: { display: "flex", gap: 8, marginTop: 8 } as React.CSSProperties,
  errorBanner: { background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 6, padding: "8px 10px", color: "#dc2626", fontSize: 12, marginBottom: 10 } as React.CSSProperties,
  aiBox: { background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 6, padding: 10, marginBottom: 12 } as React.CSSProperties,
  confidenceDot: (conf: number) => ({ display: "inline-block", width: 8, height: 8, borderRadius: "50%", marginRight: 4, background: conf > 0.6 ? "#16a34a" : conf > 0.3 ? "#d97706" : "#9ca3af" } as React.CSSProperties),
  successBox: { textAlign: "center" as const, padding: 24 },
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState<View>("loading");
  const [settings, setSettings] = useState<AddinSettings>({ mondayApiToken: "", anthropicApiKey: "" });
  const [email, setEmail] = useState<EmailContext | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [recommendation, setRecommendation] = useState<AIRecommendation | null>(null);
  const [selectedItem, setSelectedItem] = useState<SearchResult | null>(null);
  const [createBoard, setCreateBoard] = useState<string>("");
  const [createName, setCreateName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // ─── Settings inputs ───
  const [tokenInput, setTokenInput] = useState("");
  const [aiKeyInput, setAiKeyInput] = useState("");

  // ─── Boot ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const s = loadSettings();
    setSettings(s);
    setTokenInput(s.mondayApiToken);
    setAiKeyInput(s.anthropicApiKey);

    if (!hasRequiredSettings(s)) {
      setView("settings");
      return;
    }

    runAnalysis(s);
  }, []);

  const runAnalysis = useCallback(async (s: AddinSettings) => {
    setView("loading");
    setError(null);
    try {
      const ctx = await getCurrentEmailContext();
      setEmail(ctx);

      // Search Monday.com by sender domain and name
      const searchQuery = ctx.extractedCompanyName || ctx.senderDomain.split(".")[0];
      const rawItems = await searchAllBoards(s.mondayApiToken, searchQuery);

      // AI analysis (optional — gracefully degrades if no key)
      let rec: AIRecommendation;
      if (s.anthropicApiKey) {
        rec = await analyzeEmail(s.anthropicApiKey, ctx, rawItems);
      } else {
        rec = {
          suggestedBoards: ["contacts"],
          extractedCompanyName: null,
          extractedPersonName: ctx.senderName || null,
          extractedEmail: ctx.senderEmail || null,
          emailSummary: `Email from ${ctx.senderEmail} — ${ctx.subject}`,
          suggestedUpdateText: `Email from ${ctx.senderEmail}: ${ctx.subject}`,
          confidence: "low",
          reasoning: "Add an Anthropic API key in Settings to enable AI analysis.",
        };
      }

      setRecommendation(rec);
      const ranked = rankSearchResults(rawItems, rec, ctx);
      setSearchResults(ranked);
      setView("results");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setView("results");
    }
  }, []);

  // ─── Handlers ──────────────────────────────────────────────────────────────
  const handleSaveSettings = async () => {
    const newSettings = { mondayApiToken: tokenInput.trim(), anthropicApiKey: aiKeyInput.trim() };
    await saveSettings(newSettings);
    setSettings(newSettings);
    if (hasRequiredSettings(newSettings)) {
      runAnalysis(newSettings);
    }
  };

  const handleLogEmail = async () => {
    if (!selectedItem || !email) return;
    setIsProcessing(true);
    const text = recommendation?.suggestedUpdateText || `Email from ${email.senderEmail}: ${email.subject}`;
    const ok = await logEmailToItem(settings.mondayApiToken, selectedItem.item.id, text, email.senderEmail, email.subject, email.dateTime);
    setIsProcessing(false);
    if (ok) {
      setSuccessMsg(`Email logged to "${selectedItem.item.name}" in ${selectedItem.boardName}.`);
      setView("success");
    } else {
      setError("Failed to log email. Check your Monday.com token.");
    }
  };

  const handleCreateRecord = async () => {
    if (!createBoard || !createName.trim()) return;
    setIsProcessing(true);
    const newItem = await createItem(settings.mondayApiToken, createBoard, createName.trim());
    if (newItem && email) {
      const text = recommendation?.suggestedUpdateText || `Created from email: ${email.subject}`;
      await logEmailToItem(settings.mondayApiToken, newItem.id, text, email.senderEmail, email.subject, email.dateTime);
    }
    setIsProcessing(false);
    if (newItem) {
      setSuccessMsg(`Created "${createName}" in ${BOARD_CONFIGS.find((b) => b.id === createBoard)?.name || "board"} and logged email.`);
      setView("success");
    } else {
      setError("Failed to create record. Check your Monday.com token.");
    }
  };

  // ─── Confidence label ──────────────────────────────────────────────────────
  const confLabel = (conf: number) => (conf > 0.6 ? "Strong match" : conf > 0.3 ? "Possible match" : "Weak match");

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={S.container}>
      <div style={S.header}>
        <span style={S.logo}>⬡ Hadron CRM</span>
        <button style={S.settingsBtn} onClick={() => setView("settings")} title="Settings">⚙️</button>
      </div>

      {error && <div style={S.errorBanner}>⚠️ {error}</div>}

      {/* ── LOADING ── */}
      {view === "loading" && (
        <div style={{ textAlign: "center", paddingTop: 40, color: "#6b7280" }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>⬡</div>
          <div>Analyzing email…</div>
        </div>
      )}

      {/* ── SETTINGS ── */}
      {view === "settings" && (
        <div>
          <div style={{ ...S.sectionLabel, marginBottom: 12 }}>Configuration</div>
          <label style={S.label}>Monday.com API Token *</label>
          <input style={S.input} type="password" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="eyJ..." />
          <div style={{ fontSize: 11, color: "#6b7280", marginBottom: 10 }}>
            Monday.com → Profile → Developers → My Access Token
          </div>
          <label style={S.label}>Anthropic API Key (optional — enables AI analysis)</label>
          <input style={S.input} type="password" value={aiKeyInput} onChange={(e) => setAiKeyInput(e.target.value)} placeholder="sk-ant-..." />
          <div style={S.row}>
            <button style={S.btn("primary")} onClick={handleSaveSettings}>Save & Connect</button>
            {hasRequiredSettings(settings) && (
              <button style={S.btn("secondary")} onClick={() => setView("results")}>Cancel</button>
            )}
          </div>
        </div>
      )}

      {/* ── RESULTS ── */}
      {view === "results" && email && (
        <div>
          {/* Email summary */}
          <div style={S.card}>
            <div style={{ fontWeight: 600, marginBottom: 2 }}>From: {email.senderName || email.senderEmail}</div>
            <div style={{ color: "#6b7280", fontSize: 12 }}>{email.senderEmail}</div>
            <div style={{ marginTop: 4, fontSize: 12, color: "#374151" }}>{email.subject}</div>
          </div>

          {/* AI recommendation */}
          {recommendation && (
            <div style={S.aiBox}>
              <div style={{ fontWeight: 600, fontSize: 12, color: "#15803d", marginBottom: 4 }}>
                🤖 AI Analysis
                <span style={{ ...S.pill(recommendation.confidence === "high" ? "#16a34a" : recommendation.confidence === "medium" ? "#d97706" : "#9ca3af"), marginLeft: 6 }}>
                  {recommendation.confidence}
                </span>
              </div>
              <div style={{ fontSize: 12 }}>{recommendation.reasoning}</div>
              {recommendation.extractedCompanyName && (
                <div style={{ fontSize: 12, marginTop: 4 }}>🏢 <strong>Company:</strong> {recommendation.extractedCompanyName}</div>
              )}
              {recommendation.extractedPersonName && (
                <div style={{ fontSize: 12 }}>👤 <strong>Contact:</strong> {recommendation.extractedPersonName}</div>
              )}
            </div>
          )}

          {/* Matched records */}
          <div style={S.sectionLabel}>Matched Records ({searchResults.length})</div>
          {searchResults.length === 0 && (
            <div style={{ color: "#9ca3af", fontSize: 12, marginBottom: 12 }}>No matching records found.</div>
          )}
          {searchResults.slice(0, 5).map((r) => (
            <div
              key={r.item.id}
              style={selectedItem?.item.id === r.item.id ? S.cardHighlight : S.card}
              onClick={() => setSelectedItem(r)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <span style={{ confidenceDot: r.confidence }}></span>
                  <span style={{ fontWeight: 600 }}>{r.item.name}</span>
                </div>
                <span style={S.pill("#02473b")}>{r.boardName}</span>
              </div>
              <div style={{ fontSize: 11, color: "#6b7280", marginTop: 3 }}>
                <span style={S.confidenceDot(r.confidence)}></span>
                {confLabel(r.confidence)} — {r.matchReason}
              </div>
            </div>
          ))}

          {/* Actions */}
          {selectedItem && (
            <div style={{ marginTop: 12 }}>
              <div style={S.sectionLabel}>Log email to: {selectedItem.item.name}</div>
              {recommendation?.suggestedUpdateText && (
                <div style={{ ...S.card, fontSize: 12, color: "#374151", fontStyle: "italic" }}>
                  "{recommendation.suggestedUpdateText}"
                </div>
              )}
              <div style={S.row}>
                <button style={S.btn("primary")} onClick={handleLogEmail} disabled={isProcessing}>
                  {isProcessing ? "Logging…" : "Log Email"}
                </button>
                <button style={S.btn("secondary")} onClick={() => setSelectedItem(null)}>
                  Clear
                </button>
              </div>
            </div>
          )}

          <div style={{ marginTop: 14, borderTop: "1px solid #e5e7eb", paddingTop: 12 }}>
            <button
              style={S.btn("ghost")}
              onClick={() => {
                setCreateName(recommendation?.extractedCompanyName || recommendation?.extractedPersonName || "");
                setCreateBoard(BOARD_CONFIGS.find((b) => recommendation?.suggestedBoards.includes(b.type))?.id || "");
                setView("create");
              }}
            >
              + Create new record
            </button>
          </div>
        </div>
      )}

      {/* ── CREATE ── */}
      {view === "create" && (
        <div>
          <div style={S.sectionLabel}>Create New Record</div>
          <label style={S.label}>Board</label>
          <select style={{ ...S.input }} value={createBoard} onChange={(e) => setCreateBoard(e.target.value)}>
            <option value="">Select board…</option>
            {BOARD_CONFIGS.filter((b) => !b.id.startsWith("TODO_")).map((b) => (
              <option key={b.id} value={b.id}>{b.emoji} {b.name}</option>
            ))}
            {BOARD_CONFIGS.every((b) => b.id.startsWith("TODO_")) && (
              <option disabled>⚠️ No boards configured — update BOARD_CONFIGS</option>
            )}
          </select>
          <label style={S.label}>Name</label>
          <input style={S.input} value={createName} onChange={(e) => setCreateName(e.target.value)} placeholder="Company or contact name" />
          <div style={{ fontSize: 11, color: "#6b7280", marginBottom: 10 }}>
            Email will be automatically logged to the new record.
          </div>
          <div style={S.row}>
            <button style={S.btn("primary")} onClick={handleCreateRecord} disabled={isProcessing || !createBoard || !createName.trim()}>
              {isProcessing ? "Creating…" : "Create & Log Email"}
            </button>
            <button style={S.btn("secondary")} onClick={() => setView("results")}>Back</button>
          </div>
        </div>
      )}

      {/* ── SUCCESS ── */}
      {view === "success" && (
        <div style={S.successBox}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>✅</div>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>{successMsg}</div>
          <button style={{ ...S.btn("primary"), marginTop: 12 }} onClick={() => runAnalysis(settings)}>
            Analyze New Email
          </button>
        </div>
      )}
    </div>
  );
}

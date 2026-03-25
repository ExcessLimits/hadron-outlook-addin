import React from "react";
import { S, colors, fonts } from "../styles/theme";
import type { EmailContext } from "../types";

interface Props {
  email: EmailContext | null;
  aiSummary?: string;
  onSettingsClick: () => void;
}

export default function Header({ email, aiSummary, onSettingsClick }: Props) {
  return (
    <div>
      <div style={S.header}>
        <span style={S.logo}>HADRON CRM</span>
        <button style={S.settingsBtn} onClick={onSettingsClick} title="Settings">
          <span style={{ fontSize: 14 }}>&#9881;</span>
        </button>
      </div>
      {email && (
        <div style={{ marginBottom: 12, fontSize: 12 }}>
          <div style={{ color: colors.textSecondary }}>{email.senderEmail}</div>
          <div style={{ fontWeight: 600, marginTop: 2, color: colors.textPrimary }}>
            {email.subject}
          </div>
          {aiSummary && (
            <div style={{ marginTop: 4, color: colors.atomicTeal, fontStyle: "italic" }}>
              {aiSummary}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

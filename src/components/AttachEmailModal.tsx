import React, { useState } from "react";
import { S, colors } from "../styles/theme";
import { logEmail } from "../services/api";
import type { EmailContext, CrmSearchResult } from "../types";

interface Props {
  item: CrmSearchResult;
  email: EmailContext;
  aiSummary: string;
  onSuccess: (itemName: string, boardName: string) => void;
  onCancel: () => void;
}

export default function AttachEmailModal({ item, email, aiSummary, onSuccess, onCancel }: Props) {
  const defaultNote = buildDefaultNote(email, aiSummary);
  const [note, setNote] = useState(defaultNote);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await logEmail(item.item_id, note);
      if (result.success) {
        onSuccess(item.item_name, item.board_name);
      } else {
        setError("Failed to log email");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log email");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div style={S.inlinePanel}>
      <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>
        Attach to: {item.item_name}
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        style={{
          ...S.input,
          minHeight: 120,
          resize: "vertical",
          fontFamily: "inherit",
          lineHeight: 1.4,
        }}
      />
      {error && <div style={{ color: colors.errorText, fontSize: 12, marginBottom: 6 }}>{error}</div>}
      <div style={S.row}>
        <button
          style={S.btn("primary")}
          onClick={handleSubmit}
          disabled={isSubmitting || !note.trim()}
        >
          {isSubmitting ? "Logging..." : "Attach Email"}
        </button>
        <button style={S.btn("secondary")} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function buildDefaultNote(email: EmailContext, summary: string): string {
  const date = new Date(email.dateTime).toLocaleDateString("en-GB", {
    dateStyle: "medium",
  });
  const recipientList = email.recipients.map((r) => `${r.name} <${r.email}>`).join(", ");

  return `\u{1F4E7} Email Logged | ${date}

From: ${email.senderName} <${email.senderEmail}>
To: ${recipientList}
Subject: ${email.subject}

Summary: ${summary}

Logged via Hadron CRM Outlook Add-in`;
}

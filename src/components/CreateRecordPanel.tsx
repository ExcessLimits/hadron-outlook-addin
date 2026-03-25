import React, { useState } from "react";
import { S, colors } from "../styles/theme";
import { createRecord } from "../services/api";
import { BOARD_DISPLAY_CONFIGS } from "../types";
import type { EmailContext, BoardType } from "../types";

interface Props {
  email: EmailContext;
  aiSummary: string;
  suggestedBoardType?: string;
  suggestedName?: string;
  onSuccess: (itemName: string, boardName: string) => void;
  onCancel: () => void;
}

export default function CreateRecordPanel({
  email,
  aiSummary,
  suggestedBoardType,
  suggestedName,
  onSuccess,
  onCancel,
}: Props) {
  const [boardType, setBoardType] = useState<string>(suggestedBoardType || "");
  const [itemName, setItemName] = useState(suggestedName || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!boardType || !itemName.trim()) return;
    setIsSubmitting(true);
    setError(null);

    const date = new Date(email.dateTime).toLocaleDateString("en-GB", { dateStyle: "medium" });
    const recipientList = email.recipients.map((r) => `${r.name} <${r.email}>`).join(", ");
    const note = `\u{1F4E7} Email Logged | ${date}

From: ${email.senderName} <${email.senderEmail}>
To: ${recipientList}
Subject: ${email.subject}

Summary: ${aiSummary}

Logged via Hadron CRM Outlook Add-in`;

    try {
      const result = await createRecord(boardType, itemName.trim(), note);
      if (result.success) {
        onSuccess(result.item_name || itemName, result.board_name || boardType);
      } else {
        setError("Failed to create record");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create record");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div style={S.sectionTitle}>Create New Record</div>
      <div style={{ marginTop: 8 }}>
        <label style={S.label}>Board</label>
        <select
          style={S.input}
          value={boardType}
          onChange={(e) => setBoardType(e.target.value)}
        >
          <option value="">Select board...</option>
          {BOARD_DISPLAY_CONFIGS.map((b) => (
            <option key={b.type} value={b.type}>
              {b.emoji} {b.name}
            </option>
          ))}
        </select>

        <label style={S.label}>Name</label>
        <input
          style={S.input}
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder="Company or contact name"
        />

        <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 10 }}>
          Email will be automatically logged to the new record.
        </div>

        {error && <div style={{ color: colors.errorText, fontSize: 12, marginBottom: 6 }}>{error}</div>}

        <div style={S.row}>
          <button
            style={S.btn("primary")}
            onClick={handleCreate}
            disabled={isSubmitting || !boardType || !itemName.trim()}
          >
            {isSubmitting ? "Creating..." : "Create & Log Email"}
          </button>
          <button style={S.btn("secondary")} onClick={onCancel}>
            Back
          </button>
        </div>
      </div>
    </div>
  );
}

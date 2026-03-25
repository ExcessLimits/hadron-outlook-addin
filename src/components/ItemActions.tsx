import React, { useState } from "react";
import { S, colors } from "../styles/theme";
import type { CrmSearchResult, EmailContext } from "../types";
import LastUpdatePanel from "./LastUpdatePanel";
import AttachEmailModal from "./AttachEmailModal";

interface Props {
  item: CrmSearchResult;
  email: EmailContext;
  aiSummary: string;
  onEmailLogged: (itemName: string, boardName: string) => void;
}

type ActivePanel = "none" | "last_update" | "attach_email";

export default function ItemActions({ item, email, aiSummary, onEmailLogged }: Props) {
  const [activePanel, setActivePanel] = useState<ActivePanel>("none");

  function handleViewRecord() {
    window.open(item.monday_url, "_blank");
  }

  function togglePanel(panel: "last_update" | "attach_email") {
    setActivePanel((prev) => (prev === panel ? "none" : panel));
  }

  const btnStyle = (active: boolean) => ({
    padding: "6px 10px",
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    cursor: "pointer",
    border: `1px solid ${colors.border}`,
    background: active ? colors.hadronGreen : colors.cardBg,
    color: active ? "#fff" : colors.textPrimary,
  } as React.CSSProperties);

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <button style={btnStyle(false)} onClick={handleViewRecord}>
          View Record
        </button>
        <button
          style={btnStyle(activePanel === "last_update")}
          onClick={() => togglePanel("last_update")}
        >
          Last Update
        </button>
        <button
          style={btnStyle(activePanel === "attach_email")}
          onClick={() => togglePanel("attach_email")}
        >
          Attach Email
        </button>
      </div>

      {activePanel === "last_update" && (
        <LastUpdatePanel itemId={item.item_id} />
      )}

      {activePanel === "attach_email" && (
        <AttachEmailModal
          item={item}
          email={email}
          aiSummary={aiSummary}
          onSuccess={onEmailLogged}
          onCancel={() => setActivePanel("none")}
        />
      )}
    </div>
  );
}

import React from "react";
import { S, colors } from "../styles/theme";
import type { CrmSearchResult } from "../types";

interface Props {
  result: CrmSearchResult;
  isSelected: boolean;
  onSelect: () => void;
}

export default function SearchResultItem({ result, isSelected, onSelect }: Props) {
  return (
    <div
      style={isSelected ? S.cardSelected : S.card}
      onClick={onSelect}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <span style={S.confidenceDot(result.confidence)} />
          <span style={{ fontWeight: 600 }}>{result.item_name}</span>
        </div>
        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          {result.is_strategic_prospect && (
            <span style={S.strategicBadge}>Strategic Prospect</span>
          )}
          <span style={S.pill(colors.hadronGreen)}>{result.board_name}</span>
        </div>
      </div>
      <div style={{ fontSize: 11, color: colors.textSecondary, marginTop: 3 }}>
        {result.pipeline_stage && (
          <span style={{ marginRight: 8 }}>{result.pipeline_stage}</span>
        )}
        {result.confidence} - {result.match_reason}
      </div>
    </div>
  );
}

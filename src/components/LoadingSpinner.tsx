import React from "react";
import { colors } from "../styles/theme";

interface Props {
  message?: string;
}

export default function LoadingSpinner({ message }: Props) {
  return (
    <div style={{ textAlign: "center", padding: "20px 0", color: colors.textSecondary }}>
      <div
        style={{
          width: 24,
          height: 24,
          border: `3px solid ${colors.border}`,
          borderTopColor: colors.hadronGreen,
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
          margin: "0 auto 8px",
        }}
      />
      {message && <div style={{ fontSize: 12 }}>{message}</div>}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

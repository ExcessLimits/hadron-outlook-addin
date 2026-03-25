import React from "react";
import { S } from "../styles/theme";

interface Props {
  message: string;
  onRetry?: () => void;
}

export default function ErrorBanner({ message, onRetry }: Props) {
  return (
    <div style={S.errorBanner}>
      <span>{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          style={{
            marginLeft: 8,
            background: "none",
            border: "none",
            color: "#DC2626",
            textDecoration: "underline",
            cursor: "pointer",
            fontSize: 12,
          }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

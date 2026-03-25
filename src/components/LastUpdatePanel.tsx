import React, { useEffect, useState } from "react";
import { S, colors } from "../styles/theme";
import { getLastUpdate } from "../services/api";
import LoadingSpinner from "./LoadingSpinner";

interface Props {
  itemId: string;
}

export default function LastUpdatePanel({ itemId }: Props) {
  const [loading, setLoading] = useState(true);
  const [update, setUpdate] = useState<{
    body: string;
    created_at: string;
    creator_name: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getLastUpdate(itemId)
      .then((res) => {
        if (!cancelled) {
          setUpdate(res.update);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Failed to load update");
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [itemId]);

  if (loading) return <LoadingSpinner />;
  if (error) return <div style={{ ...S.inlinePanel, color: colors.errorText }}>{error}</div>;
  if (!update) return <div style={S.inlinePanel}>No updates yet.</div>;

  // Strip HTML tags from Monday.com update body
  const cleanBody = update.body.replace(/<[^>]+>/g, "").trim();

  return (
    <div style={S.inlinePanel}>
      <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 11 }}>
        {update.creator_name} - {new Date(update.created_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}
      </div>
      <div style={{ color: colors.textPrimary, whiteSpace: "pre-wrap" }}>
        {cleanBody || "(empty update)"}
      </div>
    </div>
  );
}

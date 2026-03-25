import React from "react";

// ─── Hadron Brand Tokens ──────────────────────────────────────────────────────
export const colors = {
  hadronGreen: "#02473B",
  atomicTeal: "#1A9F9C",
  electronBlue: "#80D2EB",
  photonGold: "#CD9036",
  white: "#FFFFFF",
  background: "#F8F9FA",
  cardBg: "#FFFFFF",
  border: "#E5E7EB",
  borderFocus: "#02473B",
  textPrimary: "#1A1A2E",
  textSecondary: "#6B7280",
  textMuted: "#9CA3AF",
  errorBg: "#FEF2F2",
  errorBorder: "#FECACA",
  errorText: "#DC2626",
  successBg: "#F0FDF4",
  successBorder: "#BBF7D0",
  successText: "#15803D",
};

export const fonts = {
  heading: "'Playfair Display', serif",
  body: "'Aptos Display', 'Segoe UI', system-ui, sans-serif",
};

// ─── Reusable Style Objects ───────────────────────────────────────────────────
export const S = {
  container: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textPrimary,
    padding: "12px 14px",
    minHeight: "100vh",
    background: colors.background,
  } as React.CSSProperties,

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingBottom: 10,
    borderBottom: `2px solid ${colors.hadronGreen}`,
  } as React.CSSProperties,

  logo: {
    fontFamily: fonts.heading,
    fontWeight: 700,
    fontSize: 16,
    color: colors.hadronGreen,
    letterSpacing: -0.3,
  } as React.CSSProperties,

  settingsBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    color: colors.textSecondary,
    fontSize: 16,
    padding: 0,
  } as React.CSSProperties,

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    cursor: "pointer",
    padding: "8px 0",
    userSelect: "none" as const,
  } as React.CSSProperties,

  sectionTitle: {
    fontWeight: 600,
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: "uppercase" as const,
    color: colors.textSecondary,
  } as React.CSSProperties,

  card: {
    background: colors.cardBg,
    border: `1px solid ${colors.border}`,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    cursor: "pointer",
  } as React.CSSProperties,

  cardSelected: {
    background: colors.cardBg,
    border: `2px solid ${colors.hadronGreen}`,
    borderRadius: 8,
    padding: 11, // compensate for 2px border
    marginBottom: 8,
    cursor: "pointer",
  } as React.CSSProperties,

  pill: (color: string) =>
    ({
      display: "inline-block",
      background: color,
      borderRadius: 12,
      padding: "2px 8px",
      fontSize: 11,
      fontWeight: 600,
      color: "#fff",
    }) as React.CSSProperties,

  strategicBadge: {
    display: "inline-block",
    background: colors.photonGold,
    borderRadius: 12,
    padding: "2px 8px",
    fontSize: 10,
    fontWeight: 700,
    color: "#fff",
    letterSpacing: 0.3,
  } as React.CSSProperties,

  btn: (variant: "primary" | "secondary" | "ghost") => {
    const base = {
      padding: "8px 14px",
      borderRadius: 6,
      fontWeight: 600,
      fontSize: 13,
      cursor: "pointer",
      border: "none",
      fontFamily: fonts.body,
    };
    if (variant === "primary")
      return { ...base, background: colors.hadronGreen, color: "#fff" } as React.CSSProperties;
    if (variant === "secondary")
      return { ...base, background: colors.border, color: colors.textPrimary } as React.CSSProperties;
    return { ...base, background: "none", color: colors.hadronGreen, textDecoration: "underline" } as React.CSSProperties;
  },

  input: {
    width: "100%",
    padding: "8px 10px",
    border: `1px solid #D1D5DB`,
    borderRadius: 6,
    fontSize: 13,
    boxSizing: "border-box" as const,
    marginBottom: 8,
    fontFamily: fonts.body,
  } as React.CSSProperties,

  label: {
    display: "block",
    fontWeight: 600,
    fontSize: 12,
    marginBottom: 3,
    color: "#374151",
  } as React.CSSProperties,

  row: {
    display: "flex",
    gap: 8,
    marginTop: 8,
  } as React.CSSProperties,

  errorBanner: {
    background: colors.errorBg,
    border: `1px solid ${colors.errorBorder}`,
    borderRadius: 6,
    padding: "8px 10px",
    color: colors.errorText,
    fontSize: 12,
    marginBottom: 10,
  } as React.CSSProperties,

  confidenceDot: (conf: "high" | "medium" | "low") => {
    const color = conf === "high" ? "#16A34A" : conf === "medium" ? "#D97706" : "#9CA3AF";
    return {
      display: "inline-block",
      width: 8,
      height: 8,
      borderRadius: "50%",
      marginRight: 4,
      background: color,
    } as React.CSSProperties;
  },

  inlinePanel: {
    background: "#F9FAFB",
    border: `1px solid ${colors.border}`,
    borderRadius: 6,
    padding: 10,
    marginTop: 8,
    fontSize: 12,
  } as React.CSSProperties,
};

import React, { useState } from "react";
import { S, colors } from "../styles/theme";
import type { CrmSearchResult, SectionType, EmailContext } from "../types";
import SearchResultItem from "./SearchResultItem";
import ItemActions from "./ItemActions";
import LoadingSpinner from "./LoadingSpinner";

interface Props {
  title: string;
  emoji: string;
  sectionType: SectionType;
  results: CrmSearchResult[];
  autoSelected: CrmSearchResult | null;
  isLoading: boolean;
  error: string | null;
  email: EmailContext;
  aiSummary: string;
  onSearch: (query: string) => void;
  onEmailLogged: (itemName: string, boardName: string) => void;
}

export default function SearchSection({
  title,
  emoji,
  sectionType,
  results,
  autoSelected,
  isLoading,
  error,
  email,
  aiSummary,
  onSearch,
  onEmailLogged,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(autoSelected?.item_id || null);
  const [searchQuery, setSearchQuery] = useState("");

  // Update selection when auto-selected changes
  React.useEffect(() => {
    if (autoSelected) {
      setSelectedId(autoSelected.item_id);
    }
  }, [autoSelected]);

  function handleSearch() {
    if (searchQuery.trim()) {
      onSearch(searchQuery.trim());
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      handleSearch();
    }
  }

  const selectedItem = results.find((r) => r.item_id === selectedId);

  return (
    <div style={{ borderBottom: `1px solid ${colors.border}`, paddingBottom: 8, marginBottom: 8 }}>
      {/* Section header */}
      <div
        style={S.sectionHeader}
        onClick={() => setCollapsed(!collapsed)}
      >
        <span style={S.sectionTitle}>
          {emoji} {title}
          {!isLoading && results.length > 0 && (
            <span style={{ marginLeft: 6, color: colors.textMuted }}>({results.length})</span>
          )}
        </span>
        <span style={{ color: colors.textSecondary, fontSize: 12 }}>
          {collapsed ? "\u25B8" : "\u25BE"}
        </span>
      </div>

      {!collapsed && (
        <div>
          {/* Loading state */}
          {isLoading && <LoadingSpinner />}

          {/* Error state */}
          {error && (
            <div style={{ ...S.errorBanner, fontSize: 11 }}>{error}</div>
          )}

          {/* Results */}
          {!isLoading && !error && (
            <>
              {results.length === 0 && (
                <div style={{ color: colors.textMuted, fontSize: 12, padding: "4px 0" }}>
                  No matches found.
                </div>
              )}

              {results.map((r) => (
                <div key={r.item_id}>
                  <SearchResultItem
                    result={r}
                    isSelected={r.item_id === selectedId}
                    onSelect={() => setSelectedId(r.item_id === selectedId ? null : r.item_id)}
                  />
                  {r.item_id === selectedId && selectedItem && (
                    <ItemActions
                      item={selectedItem}
                      email={email}
                      aiSummary={aiSummary}
                      onEmailLogged={onEmailLogged}
                    />
                  )}
                </div>
              ))}
            </>
          )}

          {/* Search input */}
          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
            <input
              style={{ ...S.input, marginBottom: 0, flex: 1 }}
              placeholder={`Search ${title.toLowerCase()}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <button
              style={{
                ...S.btn("secondary"),
                padding: "6px 10px",
                fontSize: 12,
                whiteSpace: "nowrap",
              }}
              onClick={handleSearch}
            >
              Search
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

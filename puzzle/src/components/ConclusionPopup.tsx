// puzzle/src/components/ConclusionPopup.tsx
import React, { useEffect, useState } from "react";
import type { Candidate } from "../types";

type Props = {
  open: boolean;
  candidates: Candidate[];
  initialIndex?: number;
  onChoose: (index: number) => void;
  onClose: () => void;
};

const ConclusionPopup: React.FC<Props> = ({
  open,
  candidates,
  initialIndex = 0,
  onChoose,
  onClose,
}) => {
  const [cursor, setCursor] = useState(
    Math.min(initialIndex, Math.max(0, candidates.length - 1))
  );

  useEffect(() => {
    setCursor(Math.min(initialIndex, Math.max(0, candidates.length - 1)));
  }, [open, initialIndex, candidates.length]);

  // ←/→・Enter・Esc のみ
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft":
          e.preventDefault();
          setCursor((c) => (c > 0 ? c - 1 : candidates.length - 1));
          break;
        case "ArrowRight":
          e.preventDefault();
          setCursor((c) => (c < candidates.length - 1 ? c + 1 : 0));
          break;
        case "Enter":
          e.preventDefault();
          onChoose(cursor);
          break;
        case "Escape":
          e.preventDefault();
          onClose();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, candidates.length, cursor, onChoose, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0, 0, 0, 0.3)",
          zIndex: 999,
        }}
      />

      {/* Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="帰結候補を選択"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "20px 24px 24px",
          background: "#ffffff",
          borderTop: "1px solid #e5e7eb",
          boxShadow: "0 -4px 24px rgba(0,0,0,.15)",
          zIndex: 1000,
          maxHeight: "60vh",
          overflow: "auto",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <strong style={{ fontSize: 16, fontWeight: 600, color: "#1f2937" }}>
            帰結候補を選択
          </strong>
          <span style={{ fontSize: 12, color: "#6b7280" }}>
            ←/→ 移動 • Enter 決定 • Esc 閉じる
          </span>
        </div>

        <div
          style={{
            display: "flex",
            gap: 12,
            overflowX: "auto",
            paddingBottom: 8,
            marginBottom: 16,
          }}
        >
          {candidates.map((c, i) => {
            const active = i === cursor;
            return (
              <button
                key={c.id}
                onClick={() => setCursor(i)}
                aria-current={active ? "true" : undefined}
                style={{
                  minWidth: 240,
                  maxWidth: 320,
                  padding: "14px 16px",
                  borderRadius: 8,
                  textAlign: "left",
                  border: active ? "2px solid #3b82f6" : "1px solid #e5e7eb",
                  background: active ? "#eff6ff" : "#ffffff",
                  boxShadow: active
                    ? "0 4px 12px rgba(59, 130, 246, 0.15)"
                    : "0 1px 3px rgba(0,0,0,.05)",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    marginBottom: 6,
                    fontSize: 14,
                    color: "#1f2937",
                  }}
                >
                  {c.label}
                </div>
                {c.note && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "#6b7280",
                      lineHeight: 1.5,
                    }}
                  >
                    {c.note}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => onChoose(cursor)}
            style={{
              flex: 1,
              padding: "10px 16px",
              borderRadius: 6,
              border: "1px solid #3b82f6",
              background: "#3b82f6",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            この帰結を採用（Enter）
          </button>
          <button
            onClick={onClose}
            style={{
              padding: "10px 16px",
              borderRadius: 6,
              border: "1px solid #d1d5db",
              background: "#ffffff",
              color: "#374151",
              fontWeight: 500,
              fontSize: 14,
            }}
          >
            閉じる（Esc）
          </button>
        </div>
      </div>
    </>
  );
};

export default ConclusionPopup;

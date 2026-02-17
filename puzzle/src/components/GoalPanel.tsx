// puzzle/src/components/GoalPanel.tsx
import React, { forwardRef, useImperativeHandle } from "react";

export type GoalPanelAPI = {
  /** キー操作(Q)などから宣言をトリガー */
  declareProof: () => void;
};

type Props = {
  goalLabel: string;              // 画面表示用
  status: "idle" | "proven" | "notYet";
  onDeclare: () => void;          // クリック/ショートカット時のハンドラ
  onAssume?: () => void;          // 背理法：仮定ボタンのハンドラ
  onConstruct?: () => void;       // 補助点追加ボタンのハンドラ
};

const GoalPanel = forwardRef<GoalPanelAPI, Props>(function GoalPanel(
  { goalLabel, status, onDeclare, onAssume, onConstruct },
  ref
) {
  useImperativeHandle(ref, () => ({
    declareProof: () => onDeclare(),
  }));

  const badgeStyle: React.CSSProperties =
    status === "proven"
      ? { background: "#16a34a", color: "#fff" }
      : status === "notYet"
      ? { background: "#ef4444", color: "#fff" }
      : { background: "#e5e7eb", color: "#111" };

  const badgeText =
    status === "proven" ? "達成" : status === "notYet" ? "未達" : "未判定";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: "#1f2937" }}>Goal</h3>
          <span
            style={{
              ...badgeStyle,
              fontSize: 11,
              borderRadius: 999,
              padding: "2px 10px",
              fontWeight: 600,
            }}
          >
            {badgeText}
          </span>
        </div>
      </div>

      <div
        style={{
          fontSize: 13,
          color: "#374151",
          lineHeight: 1.5,
          padding: "10px 12px",
          background: "#f9fafb",
          borderRadius: 6,
          border: "1px solid #e5e7eb",
        }}
      >
        {goalLabel}
      </div>

      <button
        onClick={onDeclare}
        style={{
          padding: "10px 16px",
          borderRadius: 6,
          border: "1px solid #d1d5db",
          background: "#ffffff",
          fontWeight: 600,
          fontSize: 13,
          color: "#374151",
          width: "100%",
        }}
        title="証明を宣言（Q）"
      >
        証明を宣言（Q）
      </button>

      {(onAssume || onConstruct) && (
        <div style={{ display: 'flex', gap: 8 }}>
          {onAssume && (
            <button
              onClick={onAssume}
              style={{
                flex: 1,
                padding: "10px 16px",
                borderRadius: 6,
                border: "1px solid #d1d5db",
                background: "#a855f7",
                color: "#fff",
                fontWeight: 600,
                fontSize: 13,
              }}
              title="背理法で仮定する"
            >
              仮定（背理法）
            </button>
          )}
          {onConstruct && (
            <button
              onClick={onConstruct}
              style={{
                flex: 1,
                padding: "10px 16px",
                borderRadius: 6,
                border: "1px solid #d1d5db",
                background: "#dc2626",
                color: "#fff",
                fontWeight: 600,
                fontSize: 13,
              }}
              title="補助点を追加"
            >
              補助点追加
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export default GoalPanel;

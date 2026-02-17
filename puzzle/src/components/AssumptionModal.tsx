import React, { useState } from "react";
import type { Fact } from "../engineBridge";

type Props = {
  open: boolean;
  availablePoints: string[];  // 利用可能な点のリスト（pointListから取得）
  onAssume: (fact: Fact) => void;  // 仮定を確定
  onClose: () => void;
};

// 背理法で仮定可能な命題の種類
type PropositionKind = {
  kind: string;
  label: string;
  argsCount: number;
  description: string;
};

const PROPOSITION_KINDS: PropositionKind[] = [
  { kind: "geo.parallel", label: "平行", argsCount: 4, description: "2つの線分が平行 parallel(A,B,C,D) = AB∥CD" },
  { kind: "geo.eqLength", label: "等長", argsCount: 4, description: "2つの線分の長さが等しい eqLength(A,B,C,D) = AB=CD" },
  { kind: "geo.eqAngle", label: "等角", argsCount: 6, description: "2つの角が等しい eqAngle(A,B,C,D,E,F) = ∠ABC=∠DEF" },
  { kind: "geo.perpendicular", label: "垂直", argsCount: 4, description: "2つの線分が垂直 perpendicular(A,B,C,D) = AB⊥CD" },
  { kind: "geo.collinear", label: "3点共線", argsCount: 3, description: "3点が一直線上にある collinear(A,B,C)" },
];

const AssumptionModal: React.FC<Props> = ({ open, availablePoints, onAssume, onClose }) => {
  const [step, setStep] = useState<1 | 2>(1); // Step 1: 命題選択, Step 2: 点選択
  const [selectedKind, setSelectedKind] = useState<PropositionKind | null>(null);
  const [selectedPoints, setSelectedPoints] = useState<string[]>([]);

  if (!open) return null;

  const handleKindSelect = (kind: PropositionKind) => {
    setSelectedKind(kind);
    setSelectedPoints([]);
    setStep(2);
  };

  const handlePointToggle = (point: string) => {
    if (!selectedKind) return;

    const index = selectedPoints.indexOf(point);
    if (index >= 0) {
      // 既に選択済み → 削除
      setSelectedPoints(selectedPoints.filter(p => p !== point));
    } else {
      // 未選択 → 追加（最大数まで）
      if (selectedPoints.length < selectedKind.argsCount) {
        setSelectedPoints([...selectedPoints, point]);
      }
    }
  };

  const handleConfirm = () => {
    if (!selectedKind || selectedPoints.length !== selectedKind.argsCount) return;

    // 否定を作成
    const negatedFact: Fact = {
      kind: `not.${selectedKind.kind}`,
      args: selectedPoints,
    };

    onAssume(negatedFact);

    // リセット
    setStep(1);
    setSelectedKind(null);
    setSelectedPoints([]);
    onClose();
  };

  const handleBack = () => {
    setStep(1);
    setSelectedKind(null);
    setSelectedPoints([]);
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: 8,
          padding: 24,
          maxWidth: 600,
          width: "90%",
          maxHeight: "80vh",
          overflow: "auto",
          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>背理法: 命題を仮定</h2>
        <p style={{ fontSize: 14, color: "#6b7280", marginBottom: 16 }}>
          矛盾を導くために命題の<strong>否定</strong>を仮定します
        </p>

        {step === 1 && (
          <>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Step 1: 命題の種類を選択</h3>
            <div style={{ marginBottom: 16 }}>
              {PROPOSITION_KINDS.map((kind) => (
                <div
                  key={kind.kind}
                  onClick={() => handleKindSelect(kind)}
                  style={{
                    padding: 12,
                    margin: "8px 0",
                    border: "1px solid #e5e7eb",
                    borderRadius: 6,
                    cursor: "pointer",
                    backgroundColor: "#fff",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "#f3f4f6";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "#fff";
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{kind.label}</div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{kind.description}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={onClose}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: "#374151",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                キャンセル
              </button>
            </div>
          </>
        )}

        {step === 2 && selectedKind && (
          <>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Step 2: 点を選択</h3>
            <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 12 }}>
              <strong>{selectedKind.label}</strong>の否定を仮定します。{selectedKind.argsCount}個の点を選択してください。
            </div>
            <div style={{ fontSize: 12, color: "#9ca3af", marginBottom: 12 }}>
              選択中: {selectedPoints.join(", ") || "なし"} ({selectedPoints.length}/{selectedKind.argsCount})
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(60px, 1fr))",
              gap: 8,
              marginBottom: 16
            }}>
              {availablePoints.map((point) => {
                const isSelected = selectedPoints.includes(point);
                return (
                  <button
                    key={point}
                    onClick={() => handlePointToggle(point)}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: isSelected ? "2px solid #3b82f6" : "1px solid #d1d5db",
                      background: isSelected ? "#dbeafe" : "#fff",
                      color: isSelected ? "#1e40af" : "#374151",
                      fontWeight: isSelected ? 600 : 400,
                      fontSize: 14,
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {point}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={handleBack}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: "#374151",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                戻る
              </button>
              <button
                onClick={handleConfirm}
                disabled={selectedPoints.length !== selectedKind.argsCount}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  borderRadius: 6,
                  border: "none",
                  background: selectedPoints.length !== selectedKind.argsCount ? "#d1d5db" : "#a855f7",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: selectedPoints.length !== selectedKind.argsCount ? "not-allowed" : "pointer",
                }}
              >
                否定を仮定する
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AssumptionModal;

import React, { useState } from "react";
import type { Fact } from "../engineBridge";
import { CONSTRUCTION_TEMPLATES, type ConstructionTemplate } from "../constructionTemplates";

type Props = {
  open: boolean;
  availablePoints: string[];
  onConstruct: (newPoint: string, facts: Fact[]) => void;
  onClose: () => void;
};

/**
 * 補助点追加モーダル
 *
 * 3ステップUI:
 * 1. テンプレート選択
 * 2. パラメータ点選択
 * 3. 新しい点名入力
 */
const PointConstructionModal: React.FC<Props> = ({ open, availablePoints, onConstruct, onClose }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedTemplate, setSelectedTemplate] = useState<ConstructionTemplate | null>(null);
  const [selectedPoints, setSelectedPoints] = useState<string[]>([]);
  const [newPointName, setNewPointName] = useState("");
  const [validationError, setValidationError] = useState("");

  if (!open) return null;

  // Step 1: テンプレート選択
  const handleTemplateSelect = (template: ConstructionTemplate) => {
    setSelectedTemplate(template);
    setSelectedPoints([]);
    setNewPointName("");
    setValidationError("");

    if (template.parameterCount === 0) {
      // パラメータ不要の場合は直接Step 3へ
      setStep(3);
    } else {
      setStep(2);
    }
  };

  // Step 2: パラメータ点選択
  const handlePointToggle = (point: string) => {
    if (!selectedTemplate) return;

    const index = selectedPoints.indexOf(point);
    if (index >= 0) {
      // 既に選択済み → 削除
      setSelectedPoints(selectedPoints.filter(p => p !== point));
    } else {
      // 未選択 → 追加（最大数まで）
      if (selectedPoints.length < selectedTemplate.parameterCount) {
        setSelectedPoints([...selectedPoints, point]);
      }
    }
  };

  const handleProceedToNameInput = () => {
    if (!selectedTemplate || selectedPoints.length !== selectedTemplate.parameterCount) return;
    setStep(3);
  };

  // Step 3: 点名入力とバリデーション
  const validatePointName = (name: string): string => {
    if (!name) {
      return "点名を入力してください";
    }

    // 正規表現チェック: A-Z で始まり、数字とアポストロフィ(')を含んでもよい
    if (!/^[A-Z][0-9]*'*$/.test(name)) {
      return "点名は大文字アルファベットで始まり、数字とアポストロフィ(')のみ含むことができます（例: D, E1, F'）";
    }

    // 既存点との重複チェック
    if (availablePoints.includes(name)) {
      return "既に存在する点名です";
    }

    return "";
  };

  const handlePointNameChange = (value: string) => {
    setNewPointName(value);
    const error = validatePointName(value);
    setValidationError(error);
  };

  const handleConfirm = () => {
    if (!selectedTemplate) return;

    const error = validatePointName(newPointName);
    if (error) {
      setValidationError(error);
      return;
    }

    // 構築条件生成
    const facts = selectedTemplate.generateFacts(newPointName, selectedPoints);

    onConstruct(newPointName, facts);

    // リセット
    setStep(1);
    setSelectedTemplate(null);
    setSelectedPoints([]);
    setNewPointName("");
    setValidationError("");
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
      setSelectedTemplate(null);
      setSelectedPoints([]);
    } else if (step === 3) {
      if (selectedTemplate && selectedTemplate.parameterCount === 0) {
        setStep(1);
        setSelectedTemplate(null);
      } else {
        setStep(2);
        setNewPointName("");
        setValidationError("");
      }
    }
  };

  const handleModalClose = () => {
    // リセット
    setStep(1);
    setSelectedTemplate(null);
    setSelectedPoints([]);
    setNewPointName("");
    setValidationError("");
    onClose();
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
      onClick={handleModalClose}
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
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>補助点を追加</h2>
        <p style={{ fontSize: 14, color: "#6b7280", marginBottom: 16 }}>
          証明に必要な補助点を構築します
        </p>

        {/* Step 1: テンプレート選択 */}
        {step === 1 && (
          <>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Step 1: 構築方法を選択</h3>
            <div style={{ marginBottom: 16 }}>
              {CONSTRUCTION_TEMPLATES.map((template) => (
                <div
                  key={template.id}
                  onClick={() => handleTemplateSelect(template)}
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
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{template.label}</div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{template.description}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={handleModalClose}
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

        {/* Step 2: パラメータ点選択 */}
        {step === 2 && selectedTemplate && (
          <>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Step 2: 点を選択</h3>
            <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 12 }}>
              <strong>{selectedTemplate.label}</strong>を構築します。{selectedTemplate.parameterCount}個の点を選択してください。
            </div>
            <div style={{ fontSize: 12, color: "#9ca3af", marginBottom: 12 }}>
              {selectedTemplate.parameterLabels.map((label, i) => (
                <div key={i}>
                  {label}: {selectedPoints[i] || "未選択"}
                </div>
              ))}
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
                onClick={handleProceedToNameInput}
                disabled={selectedPoints.length !== selectedTemplate.parameterCount}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  borderRadius: 6,
                  border: "none",
                  background: selectedPoints.length !== selectedTemplate.parameterCount ? "#d1d5db" : "#3b82f6",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: selectedPoints.length !== selectedTemplate.parameterCount ? "not-allowed" : "pointer",
                }}
              >
                次へ
              </button>
            </div>
          </>
        )}

        {/* Step 3: 点名入力 */}
        {step === 3 && selectedTemplate && (
          <>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Step 3: 点名を入力</h3>
            <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 12 }}>
              新しい点の名前を入力してください（例: D, E1, F'）
            </div>

            {selectedTemplate.parameterCount > 0 && (
              <div style={{ fontSize: 12, color: "#9ca3af", marginBottom: 12, padding: "8px 12px", background: "#f9fafb", borderRadius: 6 }}>
                構築: {selectedTemplate.label} ({selectedPoints.join(", ")})
              </div>
            )}

            <input
              type="text"
              value={newPointName}
              onChange={(e) => handlePointNameChange(e.target.value)}
              placeholder="点名（例: D, E1, F'）"
              autoFocus
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 6,
                border: validationError ? "2px solid #ef4444" : "1px solid #d1d5db",
                fontSize: 14,
                marginBottom: 8,
              }}
            />

            {validationError && (
              <div style={{ fontSize: 12, color: "#ef4444", marginBottom: 12 }}>
                {validationError}
              </div>
            )}

            <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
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
                disabled={!!validationError || !newPointName}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  borderRadius: 6,
                  border: "none",
                  background: (validationError || !newPointName) ? "#d1d5db" : "#dc2626",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: (validationError || !newPointName) ? "not-allowed" : "pointer",
                }}
              >
                補助点を追加
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PointConstructionModal;

// puzzle/src/components/PuzzleController.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import KnowledgePanel from "./KnowledgePanel";
import type { KnowledgePanelAPI } from "./KnowledgePanel";
import ConclusionPopup from "./ConclusionPopup";
import AssumptionModal from "./AssumptionModal";
import PointConstructionModal from "./PointConstructionModal";
import GoalPanel from "./GoalPanel";
import type { GoalPanelAPI } from "./GoalPanel";
import CanvasPanel from "./CanvasPanel";
import type { CanvasAPI } from "./CanvasPanel";
import GeometryEditor from "./GeometryEditor";

import { getEngine, type Fact, type InferenceOptions } from "../engineBridge";
import type { Candidate } from "../types";

import {
  factId,
  ensureFactDisplays,
  fallbackDisplay,
  type FactDisplay,
} from "../factDisplayCache";
import { seedGoal } from "../activePuzzle";

function factToNodeId(f: Fact): string {
  return factId(f);
}

function planRulesAndOptions(premises: Fact[]): { ruleIds: string[]; opts: InferenceOptions } {
  const ruleIds = premises
    .filter((f) => f.kind.startsWith("use."))
    .map((f) => f.kind.slice(4));
  const opts: InferenceOptions = {
    mode: "once",
    includeKnown: false,
    requireUseAllInputFacts: true,
  };
  return { ruleIds, opts };
}

// ===== ゴール（UI内での簡易判定） =====
type GoalStatus = "idle" | "proven" | "notYet";
const GOAL_FACT: Fact = seedGoal.atom || { kind: "unknown", args: [] };
const GOAL_LABEL = seedGoal.title || "ゴールを示せ";

const PuzzleController: React.FC = () => {
  const knowledgeRef = useRef<KnowledgePanelAPI>(null);
  const goalRef = useRef<GoalPanelAPI>(null);
  const canvasRef = useRef<CanvasAPI>(null);

  // Engine クライアント（シングルトン）
  const engine = useMemo(() => getEngine("ja"), []);

  const [popupOpen, setPopupOpen] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [lastPremises, setLastPremises] = useState<Fact[]>([]);

  // ゴール状態（UI内管理）
  const [goalStatus, setGoalStatus] = useState<GoalStatus>("idle");

  // 図形エディタの表示状態
  const [geometryEditorOpen, setGeometryEditorOpen] = useState(false);

  // 背理法：仮定モーダルの表示状態
  const [assumptionModalOpen, setAssumptionModalOpen] = useState(false);

  // 補助点追加モーダルの表示状態
  const [pointConstructionModalOpen, setPointConstructionModalOpen] = useState(false);

  // ★ 翻訳キャッシュ（起動時/推論時に埋める）
  const [displayMap, setDisplayMap] = useState<Record<string, FactDisplay>>({});

  // 選択されたノードIDのセット（KnowledgePanelの選択と連動）
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());

  // ★ Canvas 同期用：現在 Canvas に存在する結論ノードIDs と、その復元用前提マップ
  const presentResultIds = useRef<Set<string>>(new Set());
  const resultPremisesMap = useRef<Map<string, string[]>>(new Map());

  // キャッシュ参照（UI見え方はここ経由に寄せる）
  const getDisplay = (f: Fact): FactDisplay => {
    const id = factId(f);
    return displayMap[id] ?? fallbackDisplay(f);
  };

  // ===== グローバル・キーハンドラ =====
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (popupOpen) return;

      if (e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === "z") {
          e.preventDefault();
          knowledgeRef.current?.undo();
          return;
        }
        if (k === "y") {
          e.preventDefault();
          knowledgeRef.current?.redo();
          return;
        }
        if (k === "r") {
          e.preventDefault();
          knowledgeRef.current?.reset();
          setGoalStatus("idle");
          for (const id of Array.from(presentResultIds.current)) {
            canvasRef.current?.removeNode(id);
            presentResultIds.current.delete(id);
          }
          return;
        }
      }

      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          knowledgeRef.current?.moveSelectionUp();
          break;
        case "ArrowDown":
          e.preventDefault();
          knowledgeRef.current?.moveSelectionDown();
          break;
        case " ":
          e.preventDefault();
          knowledgeRef.current?.toggleSelection();
          break;
        case "Enter":
          e.preventDefault();
          knowledgeRef.current?.confirmSelection();
          break;
        case "q":
        case "Q":
          e.preventDefault();
          handleDeclareProof();
          break;
      }
    };
    window.addEventListener("keydown", handler, { passive: false });
    return () => window.removeEventListener("keydown", handler);
  }, [popupOpen]);

  // ===== 証明宣言（UI内判定） =====
  const sameFact = (a: Fact, b: Fact): boolean =>
    a.kind === b.kind &&
    (a.args?.length ?? 0) === (b.args?.length ?? 0) &&
    (a.args ?? []).every((t: string, i: number) => t === (b.args ?? [])[i]);

  const handleDeclareProof = () => {
    const facts = knowledgeRef.current?.getAllFacts() ?? [];
    const ok = facts.some((f) => sameFact(f, GOAL_FACT));
    setGoalStatus(ok ? "proven" : "notYet");
    alert(ok ? "証明を達成しました！" : "まだゴールは満たしていません。");
  };

  // ===== 背理法：仮定モーダルを開く =====
  const handleOpenAssumptionModal = () => {
    setAssumptionModalOpen(true);
  };

  // ===== 補助点追加モーダルを開く =====
  const handleOpenConstructionModal = () => {
    setPointConstructionModalOpen(true);
  };

  // ===== 背理法：仮定を確定 =====
  const handleAssume = (negatedFact: Fact) => {
    // 仮定（否定命題）をKnowledgePanelに追加
    knowledgeRef.current?.addFacts([negatedFact]);

    // Canvasに仮定ノード (AS) を追加
    const assumptionId = factToNodeId(negatedFact);
    const disp = getDisplay(negatedFact);
    canvasRef.current?.addNode({
      id: assumptionId,
      attr: "AS", // Assumption
      title: disp.title,
      body: disp.body || negatedFact.args.join(","),
      x: 120,
      y: 120,
    });

    presentResultIds.current.add(assumptionId);
    setAssumptionModalOpen(false);

    // TODO: 仮定スタックに追加（次のフェーズで実装）
  };

  // ===== 補助点追加を確定 =====
  const handleConstruct = (newPoint: string, constructionFacts: Fact[]) => {
    // 1. pointList更新
    const facts = knowledgeRef.current?.getAllFacts() ?? [];
    const pointListFact = facts.find(f => f.kind === 'geo.pointList');
    const updatedPoints = [...(pointListFact?.args ?? []), newPoint];
    const newPointListFact: Fact = {
      kind: 'geo.pointList',
      args: updatedPoints
    };

    // 2. replaceFact使用（pointListを更新）
    if (pointListFact) {
      knowledgeRef.current?.replaceFact(pointListFact, newPointListFact);
    } else {
      // pointListFactが存在しない場合は追加
      knowledgeRef.current?.addFacts([newPointListFact]);
    }

    // 3. 構築条件追加
    if (constructionFacts.length > 0) {
      knowledgeRef.current?.addFacts(constructionFacts);
    }

    // 4. Canvas追加（構築条件が存在する場合）
    if (constructionFacts.length > 0) {
      const nodeId = factToNodeId(constructionFacts[0]);
      const disp = getDisplay(constructionFacts[0]);
      canvasRef.current?.addNode({
        id: nodeId,
        attr: "CT",  // Constructed
        title: `点${newPoint}を構築`,
        body: disp.body,
        x: 200 + Math.random() * 200,
        y: 200 + Math.random() * 200
      });
      presentResultIds.current.add(nodeId);
    }

    setPointConstructionModalOpen(false);
  };

  // ===== 推論要求（推論時に out を翻訳してキャッシュへ） =====
  const handleInfer = async (facts: Fact[]) => {
    setLastPremises(facts);

    const { ruleIds, opts } = planRulesAndOptions(facts);

    // Engine クライアントで推論実行
    const result = engine.runInference(facts, ruleIds, opts);

    if (!result.success) {
      console.warn("[inference] エラー:", result.error);
      alert(`推論エンジンエラー: ${result.error}`);
      return;
    }

    const out = result.data;

    if (out.length === 0) {
      alert("推論できません（必要十分を満たしていない可能性があります）。");
      return;
    }

    // ★ 推論時：out を翻訳してキャッシュへ（ここで一括取得）
    const ensured = ensureFactDisplays(displayMap, out, (f) => engine.formatFact(f));
    if (ensured.changed) setDisplayMap(ensured.map);

    // 候補ポップアップ（キャッシュ参照で label/note を作る）
    const cands: Candidate[] = out.map((f, i) => {
      const disp = ensured.map[factId(f)] ?? fallbackDisplay(f);
      return { id: `cand-${i}`, label: disp.title, note: disp.body, fact: f };
    });

    setCandidates(cands);
    setPopupOpen(true);
  };

  // ===== 前提ノードの確保（ID=命題文字列） =====
  const ensurePremiseNode = (f: Fact, idx: number) => {
    const id = factToNodeId(f);
    const disp = getDisplay(f); // キャッシュ参照（起動時に埋まっている想定）
    canvasRef.current?.addNode({
      id,
      attr: "H",
      title: disp.title,                 // ← 日本語タイトル
      body: disp.body || (f.args ?? []).join(","), // bodyが空なら最低限 args を出す
      x: 120 + idx * 160,
      y: 120,
    });
    return id;
  };

  // ===== 候補採用 =====
  const handleChoose = (index: number) => {
    const chosen = candidates[index];
    if (!chosen || !chosen.fact) return;
    setPopupOpen(false);
    handleChooseInternal(chosen.fact, true);
  };

  const handleChooseInternal = (fact: Fact, addToKnowledge: boolean) => {
    if (addToKnowledge) {
      knowledgeRef.current?.addFacts([fact]);
    }

    const premiseNodeIds = lastPremises.map(ensurePremiseNode);

    const resId = factToNodeId(fact);
    const disp = displayMap[resId] ?? fallbackDisplay(fact); // 推論時にキャッシュ済み想定
    canvasRef.current?.addNode({
      id: resId,
      attr: "R",
      title: disp.title,
      body: disp.body,
      premises: premiseNodeIds,
      x: premiseNodeIds.length > 0 ? 160 + (premiseNodeIds.length - 1) * 80 : 480,
      y: 320,
    });

    presentResultIds.current.add(resId);
    resultPremisesMap.current.set(resId, premiseNodeIds);
  };

  // ===== 選択状態の同期（KnowledgePanel → Canvas） =====
  const handleSelectionChanged = (selectedItemIds: Set<string>) => {
    // item.id → nodeId への変換
    const facts = knowledgeRef.current?.getAllFacts() ?? [];
    const itemIds = knowledgeRef.current?.getItemIds() ?? [];

    const nodeIds = new Set<string>();
    selectedItemIds.forEach((itemId) => {
      const index = itemIds.indexOf(itemId);
      if (index !== -1 && index < facts.length) {
        const fact = facts[index];
        const nodeId = factToNodeId(fact);
        nodeIds.add(nodeId);
      }
    });

    // Set の内容を比較して、変更があった場合のみ更新
    setSelectedNodeIds(prev => {
      if (prev.size !== nodeIds.size) return nodeIds;
      for (const id of nodeIds) {
        if (!prev.has(id)) return nodeIds;
      }
      return prev; // 変更なし
    });
  };

  // ===== ノードクリック時の選択連動（Canvas → KnowledgePanel） =====
  const handleNodeClick = (nodeId: string) => {
    // nodeId → fact → item.id への変換
    const facts = knowledgeRef.current?.getAllFacts() ?? [];
    const fact = facts.find((f) => factToNodeId(f) === nodeId);

    if (!fact) return;

    const itemId = knowledgeRef.current?.findItemIdByFact(fact);
    if (!itemId) return;

    // 現在の選択状態を取得（item.id）
    const currentSelectedFacts = knowledgeRef.current?.getSelectedFacts() ?? [];
    const currentSelectedItemIds = new Set<string>();
    for (const f of currentSelectedFacts) {
      const id = knowledgeRef.current?.findItemIdByFact(f);
      if (id) currentSelectedItemIds.add(id);
    }

    // トグル
    const newSelectedItemIds = new Set(currentSelectedItemIds);
    if (newSelectedItemIds.has(itemId)) {
      newSelectedItemIds.delete(itemId);
    } else {
      newSelectedItemIds.add(itemId);
    }

    // KnowledgePanel の選択を更新
    knowledgeRef.current?.setSelectedByIds(newSelectedItemIds);
  };

  // ===== KnowledgePanel の命題変更に追従（起動時にも走る→ここで初期翻訳を埋める） =====
  const handleFactsChanged = (facts: Fact[]) => {
    // ★ 起動時/Undo/Redo/Reset/Add 時：facts の翻訳をキャッシュへ（未翻訳分のみ）
    const ensured = ensureFactDisplays(displayMap, facts, (f) => engine.formatFact(f));
    if (ensured.changed) setDisplayMap(ensured.map);

    const now = new Set(facts.map(factToNodeId));

    // 1) 消すべき結論ノード
    for (const id of Array.from(presentResultIds.current)) {
      if (!now.has(id)) {
        canvasRef.current?.removeNode(id);
        presentResultIds.current.delete(id);
      }
    }

    // 2) 復元すべき結論ノード（Redo等）
    for (const id of now) {
      if (!presentResultIds.current.has(id) && resultPremisesMap.current.has(id)) {
        const fact = facts.find((f) => factToNodeId(f) === id);
        if (!fact) continue;

        const disp = ensured.map[id] ?? fallbackDisplay(fact);
        const premises = resultPremisesMap.current.get(id) ?? [];
        canvasRef.current?.addNode({
          id,
          attr: "R",
          title: disp.title,
          body: disp.body,
          premises,
          x: premises.length > 0 ? 160 + (premises.length - 1) * 80 : 480,
          y: 320,
        });
        presentResultIds.current.add(id);
      }
    }
  };

  const containerStyle = useMemo<React.CSSProperties>(
    () => ({
      width: "100%",
      height: "100vh",
      display: "flex",
      flexDirection: "row",
      overflow: "hidden",
      background: "#f5f7fa",
    }),
    []
  );

  const sidebarStyle = useMemo<React.CSSProperties>(
    () => ({
      width: "360px",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      borderRight: "1px solid #e5e7eb",
      background: "#ffffff",
      overflow: "hidden",
    }),
    []
  );

  const canvasAreaStyle = useMemo<React.CSSProperties>(
    () => ({
      flex: 1,
      height: "100%",
      position: "relative",
      overflow: "hidden",
    }),
    []
  );

  return (
    <div style={containerStyle}>
      {/* Left Sidebar */}
      <div style={sidebarStyle}>
        <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid #e5e7eb" }}>
          <GoalPanel
            ref={goalRef}
            goalLabel={GOAL_LABEL}
            status={goalStatus}
            onDeclare={handleDeclareProof}
            onAssume={handleOpenAssumptionModal}
            onConstruct={handleOpenConstructionModal}
          />
        </div>
        <div style={{ flex: 1, overflow: "hidden" }}>
          <KnowledgePanel
            ref={knowledgeRef}
            onInfer={handleInfer}
            onFactsChanged={handleFactsChanged}
            onSelectionChanged={handleSelectionChanged}
            renderFact={(f) => getDisplay(f)}
          />
        </div>
      </div>

      {/* Canvas Area */}
      <div style={canvasAreaStyle}>
        <CanvasPanel
          ref={canvasRef}
          onNodeClick={handleNodeClick}
          selectedNodeIds={selectedNodeIds}
        />

        {/* 図形エディタ開くボタン */}
        {!geometryEditorOpen && (
          <button
            onClick={() => setGeometryEditorOpen(true)}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              padding: '8px 16px',
              backgroundColor: '#3b82f6',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600,
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              zIndex: 900,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
            title="図形エディタを開く"
          >
            <span style={{ fontSize: 18 }}>📐</span>
            図形
          </button>
        )}

        {/* 図形エディタ */}
        {geometryEditorOpen && (
          <GeometryEditor onClose={() => setGeometryEditorOpen(false)} />
        )}
      </div>

      {/* Popup */}
      <ConclusionPopup
        open={popupOpen}
        candidates={candidates}
        onChoose={handleChoose}
        onClose={() => setPopupOpen(false)}
      />

      {/* 背理法：仮定モーダル */}
      <AssumptionModal
        open={assumptionModalOpen}
        availablePoints={(() => {
          const facts = knowledgeRef.current?.getAllFacts() ?? [];
          const pointListFact = facts.find(f => f.kind === 'geo.pointList');
          return pointListFact?.args ?? [];
        })()}
        onAssume={handleAssume}
        onClose={() => setAssumptionModalOpen(false)}
      />

      {/* 補助点追加モーダル */}
      <PointConstructionModal
        open={pointConstructionModalOpen}
        availablePoints={(() => {
          const facts = knowledgeRef.current?.getAllFacts() ?? [];
          const pointListFact = facts.find(f => f.kind === 'geo.pointList');
          return pointListFact?.args ?? [];
        })()}
        onConstruct={handleConstruct}
        onClose={() => setPointConstructionModalOpen(false)}
      />
    </div>
  );
};

export default PuzzleController;

// src/types.ts
export type Term = string;

// 導出元の種類
export type DerivationSource =
  | { type: "axiom" }                                    // 公理
  | { type: "hypothesis"; hypId: string }                // 仮定
  | { type: "inference"; premises: Fact[]; ruleId: string }  // 推論
  | { type: "assumption"; assumptionId: string };        // 背理法の仮定

export type Fact = {
  kind: string;
  args: Term[];
  // 来歴追跡（オプショナル - 既存の互換性維持）
  derivedFrom?: DerivationSource;
};

// 1ルール=1ファイル
export type Rule =
  | {
      id: string;
      kind: "generator/pairwiseReflexiveEqLength";
      premises: Fact[];
      conclusions: "generated";
    }
  | {
      id: string;
      kind: "generator/pairwiseReflexiveEqAngle";
      premises: Fact[];
      conclusions: "generated";
    }
  | {
      id: string;
      premises: Fact[];
      conclusions: Fact[];
    };

// ユニフィケーションの置換
export type Subst = {
  scalar: Map<string, Term>;   // "$A" -> "A"
  list: Map<string, Term[]>;   // "$*P" -> ["A","B","C"]
};

// 仮定スタックのエントリ
export type Assumption = {
  id: string;                    // 一意なID
  fact: Fact;                    // 仮定した命題
  parentId: string | null;       // ネストした場合の親仮定ID
  derivedFacts: Set<string>;     // この仮定から導出されたfactのkeyセット
  active: boolean;               // アクティブかどうか
};

// 矛盾情報
export type Contradiction = {
  type: "simple" | "semantic" | "transitive";
  facts: Fact[];               // 矛盾を構成するfact群
  relatedAssumption: string;   // 最も近い仮定のID
};

// 推論オプション（スコープ関連は廃止）
export type InferenceOptions = {
  mode?: "once" | "chain";     // 既定 "chain"
  maxRounds?: number;          // chain時の上限（未指定は∞）
  includeKnown?: boolean;      // 既知と同一の結論を結果に含めるか

  expandScopeWithDerived?: boolean; // 毎ラウンド導出済をプールに加える（既定 true）

  // 例 1回推論ラウンド用フィルタ：
  // 「ある結論を導くのに 全ての入力ファクト が実際に使われているものだけ採用」
  requireUseAllInputFacts?: boolean; // 既定 false

  // 仮定スタック（背理法用）
  assumptions?: Assumption[];

  // 矛盾検出時のコールバック
  onContradiction?: (contradiction: Contradiction) => void;
};

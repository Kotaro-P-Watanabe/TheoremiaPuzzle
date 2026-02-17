// puzzle/src/types.ts
// Engine の型を再利用（型の重複を避ける）
import type { Fact } from "./engineBridge";

export type { Fact };

export type NodeAttr = "A" | "H" | "D" | "R" | "C";

export type Candidate = {
  id: string;
  label: string;
  note?: string;
  fact?: Fact;
};

// パズル定義用の型
export type Proposition = {
  id: string;
  kind: NodeAttr;
  title?: string;
  body?: string;
  atom?: Fact;
  premises?: string[];
};

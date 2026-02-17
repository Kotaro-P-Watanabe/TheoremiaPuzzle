// puzzle/src/constructionTemplates.ts
import type { Fact } from "./engineBridge";

export type ConstructionTemplate = {
  id: string;
  label: string;
  description: string;
  parameterCount: number;
  parameterLabels: string[];
  generateFacts: (newPoint: string, params: string[]) => Fact[];
};

/**
 * 補助点構築テンプレート辞書
 *
 * 各テンプレートは構築条件を基本的な幾何学条件（collinear, perpendicular等）に分解します。
 */
export const CONSTRUCTION_TEMPLATES: ConstructionTemplate[] = [
  {
    id: "free-point",
    label: "自由な点",
    description: "制約のない点を追加します",
    parameterCount: 0,
    parameterLabels: [],
    generateFacts: (_newPoint: string, _params: string[]) => {
      // 自由な点は特に構築条件を追加しない
      return [];
    },
  },
  {
    id: "point-on-line",
    label: "線分上の点",
    description: "2点を通る直線上に点を追加します",
    parameterCount: 2,
    parameterLabels: ["点A", "点B"],
    generateFacts: (newPoint: string, params: string[]) => {
      const [A, B] = params;
      return [
        { kind: "geo.collinear", args: [A, newPoint, B] }
      ];
    },
  },
  {
    id: "line-intersection",
    label: "2直線の交点",
    description: "2つの直線の交点を追加します",
    parameterCount: 4,
    parameterLabels: ["直線1の点A", "直線1の点B", "直線2の点C", "直線2の点D"],
    generateFacts: (newPoint: string, params: string[]) => {
      const [A, B, C, D] = params;
      return [
        { kind: "geo.collinear", args: [A, newPoint, B] },
        { kind: "geo.collinear", args: [C, newPoint, D] }
      ];
    },
  },
  {
    id: "midpoint",
    label: "中点",
    description: "2点の中点を追加します",
    parameterCount: 2,
    parameterLabels: ["点A", "点B"],
    generateFacts: (newPoint: string, params: string[]) => {
      const [A, B] = params;
      return [
        { kind: "geo.collinear", args: [A, newPoint, B] },
        { kind: "geo.eqLength", args: [A, newPoint, newPoint, B] }
      ];
    },
  },
  {
    id: "perpendicular-foot",
    label: "垂線の足",
    description: "点から直線への垂線の足を追加します",
    parameterCount: 3,
    parameterLabels: ["点P（垂線を下ろす点）", "直線上の点A", "直線上の点B"],
    generateFacts: (newPoint: string, params: string[]) => {
      const [P, A, B] = params;
      return [
        { kind: "geo.collinear", args: [A, newPoint, B] },
        { kind: "geo.perpendicular", args: [P, newPoint, A, B] }
      ];
    },
  },
];

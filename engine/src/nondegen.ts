import type { Fact } from "./types";

// 非退化条件のルール定義
export type NonDegeneracyRule = {
  id: string;
  description: string;
  // 問題のpointListから生成される非退化条件
  generator: (points: string[]) => Fact[];
};

// 標準的な非退化条件
export const standardNonDegeneracyRules: NonDegeneracyRule[] = [
  {
    id: "nondegen.threePointsNotCollinear",
    description: "任意の3点は一直線上にない",
    generator: (points: string[]) => {
      const facts: Fact[] = [];
      if (points.length < 3) return facts;

      // すべての3点の組み合わせ
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          for (let k = j + 1; k < points.length; k++) {
            facts.push({
              kind: "not.geo.collinear",
              args: [points[i], points[j], points[k]],
              derivedFrom: { type: "axiom" },
            });
          }
        }
      }
      return facts;
    },
  },
  {
    id: "nondegen.distinctPoints",
    description: "すべての点は互いに異なる",
    generator: (points: string[]) => {
      const facts: Fact[] = [];
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          facts.push({
            kind: "not.geo.coincide",
            args: [points[i], points[j]],
            derivedFrom: { type: "axiom" },
          });
        }
      }
      return facts;
    },
  },
];

// 非退化条件を生成
export function generateNonDegeneracyConditions(
  pointList: string[],
  rules: NonDegeneracyRule[] = standardNonDegeneracyRules
): Fact[] {
  const allConditions: Fact[] = [];
  for (const rule of rules) {
    allConditions.push(...rule.generator(pointList));
  }
  return allConditions;
}

// 退化検出: 非退化条件に矛盾するfactが導出されたか
export function detectDegeneracy(
  facts: Fact[],
  nonDegenConditions: Fact[]
): Fact | null {
  for (const ndc of nonDegenConditions) {
    // not.geo.X に対して geo.X が存在するか
    if (ndc.kind.startsWith("not.")) {
      const positiveKind = ndc.kind.slice(4);
      const contradictingFact = facts.find(
        f => f.kind === positiveKind &&
             f.args.length === ndc.args.length &&
             f.args.every((arg, i) => arg === ndc.args[i])
      );
      if (contradictingFact) {
        return contradictingFact; // 退化を検出
      }
    }
  }
  return null;
}

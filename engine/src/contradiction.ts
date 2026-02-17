import type { Fact } from "./types";
import { factKey } from "./normalize";

// 単純矛盾: P と not.P
export function detectSimpleContradiction(facts: Fact[]): Fact[] | null {
  const normalSet = new Set<string>();
  const negatedSet = new Map<string, Fact>(); // key -> negated fact

  for (const f of facts) {
    if (f.kind.startsWith("not.")) {
      const positiveKind = f.kind.slice(4);
      const positiveKey = factKey({ kind: positiveKind, args: f.args });
      negatedSet.set(positiveKey, f);
    } else {
      normalSet.add(factKey(f));
    }
  }

  // 矛盾チェック
  for (const nf of facts) {
    if (!nf.kind.startsWith("not.")) {
      const key = factKey(nf);
      const negated = negatedSet.get(key);
      if (negated && normalSet.has(key)) {
        return [nf, negated];
      }
    }
  }

  return null;
}

// 意味的矛盾: parallel ⇔ intersect など
export function detectSemanticContradiction(facts: Fact[]): Fact[] | null {
  // 矛盾ペアの定義
  const contradictionPairs: Array<{
    kind1: string;
    kind2: string;
    argsMatch: (args1: string[], args2: string[]) => boolean;
  }> = [
    {
      kind1: "geo.parallel",
      kind2: "geo.intersect",
      argsMatch: (a1, a2) => {
        // parallel(AB,CD) ⇔ intersect(AB,CD)
        // args: [A,B,C,D] の順序を考慮
        return (
          (a1[0] === a2[0] && a1[1] === a2[1] && a1[2] === a2[2] && a1[3] === a2[3]) ||
          (a1[0] === a2[2] && a1[1] === a2[3] && a1[2] === a2[0] && a1[3] === a2[1])
        );
      },
    },
    // 他の矛盾ペアも追加可能
  ];

  for (const pair of contradictionPairs) {
    const facts1 = facts.filter(f => f.kind === pair.kind1);
    const facts2 = facts.filter(f => f.kind === pair.kind2);

    for (const f1 of facts1) {
      for (const f2 of facts2) {
        if (pair.argsMatch(f1.args, f2.args)) {
          return [f1, f2];
        }
      }
    }
  }

  return null;
}

// 推移的矛盾: eqLengthグラフでの反射律違反など
export function detectTransitiveContradiction(facts: Fact[]): Fact[] | null {
  // eqLength(A,B,C,D) から等号グラフを構築
  const graph = new Map<string, Set<string>>(); // segment -> equivalent segments

  const addEdge = (seg1: string, seg2: string) => {
    if (!graph.has(seg1)) graph.set(seg1, new Set());
    if (!graph.has(seg2)) graph.set(seg2, new Set());
    graph.get(seg1)!.add(seg2);
    graph.get(seg2)!.add(seg1);
  };

  for (const f of facts) {
    if (f.kind === "geo.eqLength" && f.args.length === 4) {
      const seg1 = `${f.args[0]}-${f.args[1]}`;
      const seg2 = `${f.args[2]}-${f.args[3]}`;
      addEdge(seg1, seg2);
    }
  }

  // 反射律違反: X=Y かつ not.eqLength(X,Y)
  for (const f of facts) {
    if (f.kind === "not.geo.eqLength" && f.args.length === 4) {
      const seg1 = `${f.args[0]}-${f.args[1]}`;
      const seg2 = `${f.args[2]}-${f.args[3]}`;

      // BFSで到達可能かチェック
      const visited = new Set<string>();
      const queue = [seg1];
      let found = false;

      while (queue.length > 0 && !found) {
        const current = queue.shift()!;
        if (visited.has(current)) continue;
        visited.add(current);

        if (current === seg2) {
          found = true;
          break;
        }

        const neighbors = graph.get(current);
        if (neighbors) {
          queue.push(...neighbors);
        }
      }

      if (found) {
        // 矛盾: グラフ上で等しいのに not.eqLength が主張されている
        // 実際の矛盾を構成するfact列を返す（簡略版：最初の2つ）
        const eqFacts = facts.filter(
          f2 => f2.kind === "geo.eqLength" &&
               (f2.args.includes(f.args[0]) || f2.args.includes(f.args[2]))
        );
        return [f, ...eqFacts.slice(0, 2)];
      }
    }
  }

  return null;
}

// 総合矛盾検出
export function detectContradiction(facts: Fact[]): Fact[] | null {
  return (
    detectSimpleContradiction(facts) ||
    detectSemanticContradiction(facts) ||
    detectTransitiveContradiction(facts)
  );
}

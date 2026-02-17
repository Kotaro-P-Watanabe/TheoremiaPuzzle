import type { Assumption, Fact } from "./types";
import { factKey } from "./normalize";

export class HypothesisStack {
  private assumptions: Map<string, Assumption> = new Map();
  private factToAssumption: Map<string, string> = new Map(); // factKey -> assumptionId

  // 仮定を追加
  addAssumption(fact: Fact, parentId: string | null = null): string {
    const id = `assumption-${Date.now()}-${Math.random()}`;
    const assumption: Assumption = {
      id,
      fact: { ...fact, derivedFrom: { type: "assumption", assumptionId: id } },
      parentId,
      derivedFacts: new Set(),
      active: true,
    };
    this.assumptions.set(id, assumption);
    this.factToAssumption.set(factKey(fact), id);
    return id;
  }

  // 仮定から導出されたfactを記録
  recordDerivedFact(assumptionId: string, factK: string): void {
    const assumption = this.assumptions.get(assumptionId);
    if (assumption) {
      assumption.derivedFacts.add(factK);
    }
  }

  // factの来歴から最も近い仮定IDを取得（BFS）
  findClosestAssumption(fact: Fact): string | null {
    const visited = new Set<string>();
    const queue: Fact[] = [fact];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const key = factKey(current);

      if (visited.has(key)) continue;
      visited.add(key);

      // 仮定から直接導出されている?
      if (current.derivedFrom?.type === "assumption") {
        return current.derivedFrom.assumptionId;
      }

      // 推論から導出されている場合、前提を遡る
      if (current.derivedFrom?.type === "inference") {
        queue.push(...current.derivedFrom.premises);
      }

      // hypothesisから導出されている場合、そのhypothesisのIDをチェック
      if (current.derivedFrom?.type === "hypothesis") {
        const assumptionId = this.factToAssumption.get(key);
        if (assumptionId) return assumptionId;
      }
    }

    return null;
  }

  // 仮定を棄却（依存するfactをすべて削除）
  rejectAssumption(assumptionId: string): Set<string> {
    const assumption = this.assumptions.get(assumptionId);
    if (!assumption) return new Set();

    assumption.active = false;

    // この仮定とその子孫仮定から導出されたすべてのfactを収集
    const toRemove = new Set<string>();
    const collectDerived = (id: string) => {
      const a = this.assumptions.get(id);
      if (!a) return;
      a.derivedFacts.forEach(k => toRemove.add(k));
      // 子仮定も再帰的に処理
      this.assumptions.forEach(child => {
        if (child.parentId === id) collectDerived(child.id);
      });
    };
    collectDerived(assumptionId);

    return toRemove;
  }

  // アクティブな仮定を取得
  getActiveAssumptions(): Assumption[] {
    return Array.from(this.assumptions.values()).filter(a => a.active);
  }

  // 仮定を取得
  getAssumption(id: string): Assumption | undefined {
    return this.assumptions.get(id);
  }

  // すべての仮定を取得
  getAllAssumptions(): Assumption[] {
    return Array.from(this.assumptions.values());
  }

  // 仮定スタックをクリア
  clear(): void {
    this.assumptions.clear();
    this.factToAssumption.clear();
  }
}

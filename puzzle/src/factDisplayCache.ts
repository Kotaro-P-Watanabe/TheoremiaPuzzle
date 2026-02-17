// puzzle/src/factDisplayCache.ts
import type { Fact } from "./types";

export type FactDisplay = { title: string; body: string };

/** キャッシュキー（Canvas node id とも共通化） */
export function factId(f: Fact): string {
  return `${f.kind}(${(f.args ?? []).join(",")})`;
}

/**
 * 既存displayMapに対して、facts のうち未登録分だけ translate して追加した新しい map を返す
 * - translate は同期関数（formatFactForUI 想定）
 */
export function ensureFactDisplays(
  displayMap: Record<string, FactDisplay>,
  facts: Fact[],
  translate: (f: Fact) => FactDisplay
): { map: Record<string, FactDisplay>; changed: boolean } {
  let changed = false;
  const next = { ...displayMap };

  for (const f of facts) {
    const id = factId(f);
    if (next[id]) continue;
    next[id] = translate(f);
    changed = true;
  }
  return { map: next, changed };
}

/** フォールバック表示（キャッシュに無い時用） */
export function fallbackDisplay(f: Fact): FactDisplay {
  const argStr = (f.args ?? []).join(",");
  return { title: `${f.kind}(${argStr})`, body: "" };
}

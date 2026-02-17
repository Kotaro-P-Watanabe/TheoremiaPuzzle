// ブラウザ専用: Viteの import.meta.glob で rules/**/*.json を全部取り込む
import type { Rule } from "./types";

// ../rules/geo/sssCongruence.json などを { default: <json> } として得る
const files = import.meta.glob("../rules/**/*.json", {
  eager: true,
  import: "default",
});

const RULES: Record<string, Rule> = {};
for (const [p, mod] of Object.entries(files)) {
  // "../rules/geo/sssCongruence.json" → "geo.sssCongruence"
  const id = p.replace(/^..\/rules\//, "").replace(/\.json$/, "").replace(/\//g, ".");
  RULES[id] = mod as Rule;
}

export function loadRules(ids: string[]): Rule[] {
  return ids.map((id) => {
    const r = RULES[id];
    if (!r) throw new Error(`Rule not found: ${id}`);
    return r;
  });
}

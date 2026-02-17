// engine/src/formatRule.browser.ts
type RuleI18n = { short: string; long: string };

// ブラウザ用：rules 配下をまとめて読む（Vite）
const RULE_MODS = import.meta.glob("../rules/*/*.json", { eager: true }) as Record<
  string,
  { default: any }
>;

// id -> ruleJson のインデックス
const RULE_INDEX = new Map<string, any>();
for (const mod of Object.values(RULE_MODS)) {
  const r = mod?.default;
  if (r?.id) RULE_INDEX.set(r.id, r);
}

export function formatRule(ruleId: string, lang: string): RuleI18n {
  const r = RULE_INDEX.get(ruleId);
  if (!r) return { short: ruleId, long: ruleId };

  const t = (lang === "ja" ? r.ja : r[lang]) as Partial<RuleI18n> | undefined;
  if (t?.short || t?.long) {
    return {
      short: t?.short ?? ruleId,
      long: t?.long ?? t?.short ?? ruleId,
    };
  }
  return { short: ruleId, long: ruleId };
}

import fs from "fs";
import path from "path";

/**
 * fact.kind = "geo.eqLength"
 * fact.args = { A:"P", B:"Q", C:"R", D:"S" }
 */
export function formatFact(
  fact: { kind: string; args: Record<string, string | string[]> },
  lang: string
): { short: string; long: string } {
  // === 1. 翻訳辞書の読み込み ===
  const dictPath = path.resolve(
    __dirname,
    `../translations/geo/${lang}.json`
  );
  let dict: Record<
    string,
    { short: string; long: string }
  > = {};
  try {
    dict = JSON.parse(fs.readFileSync(dictPath, "utf-8"));
  } catch {
    console.warn(`Translation file not found: ${dictPath}`);
  }

  // === 2. テンプレート取得 ===
  const entry = dict[fact.kind] || dict["template"];
  if (!entry) {
    const joined = Object.values(fact.args ?? {}).join(",");
    return {
      short: `${fact.kind}(${joined})`,
      long: `${fact.kind}(${joined})`,
    };
  }

  // === 3. テンプレート展開 ===
  const applyTemplate = (template: string): string => {
    let out = template;

    // (1) 可変長 $*X
    out = out.replace(/\$\*([A-Z]+)/g, (_, key: string) => {
      const val = fact.args[key];
      if (Array.isArray(val)) return val.join(",");
      return String(val ?? "");
    });

    // (2) 単一 $X
    out = out.replace(/\$([A-Z]+)/g, (_, key: string) => {
      const val = fact.args[key];
      if (Array.isArray(val)) return val.join(",");
      return String(val ?? "");
    });

    // (3) エスケープ @
    out = out.replace(/@([A-Za-z0-9])/g, "$1");

    return out;
  };

  return {
    short: applyTemplate(entry.short),
    long: applyTemplate(entry.long),
  };
}

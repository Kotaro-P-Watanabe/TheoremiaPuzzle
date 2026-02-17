// engine/src/formatFact.browser.ts
// �z��̂ݑΉ��Łifact.args �� string[] �����ҁj
// ������ engine/translations/[namespace]/[lang].json �������

type DictEntry = { short: string; long: string };
type Dict = Record<string, DictEntry>;

// Vite �� glob �� translations ��S���ǂݍ��ށi�u���E�U�����j
const DICTS = import.meta.glob("../translations/*/*.json", { eager: true }) as Record<
  string,
  { default: Dict }
>;

// �L���b�V���inamespace/lang -> dict�j
const dictCache = new Map<string, Dict>();

function parseKind(kind: string): { ns: string; key: string } {
  // 否定命題 (not.geo.parallel) の処理
  if (kind.startsWith("not.")) {
    const rest = kind.slice(4); // "not."を削除
    const i = rest.indexOf(".");
    if (i < 0) return { ns: "common", key: kind }; // fallback
    const ns = rest.slice(0, i); // "geo"
    const key = "not." + rest.slice(i + 1); // "not.parallel"
    return { ns, key };
  }

  // 通常の処理
  const i = kind.indexOf(".");
  if (i < 0) return { ns: "common", key: kind }; // �s���I�h������ common �����i�C�Ӂj
  return { ns: kind.slice(0, i), key: kind.slice(i + 1) };
}

function getDict(ns: string, lang: string): Dict {
  const cacheKey = `${ns}/${lang}`;
  const hit = dictCache.get(cacheKey);
  if (hit) return hit;

  // glob �̃L�[�͑��΃p�X������ɂȂ�i��: "../translations/geo/ja.json"�j
  const path = `../translations/${ns}/${lang}.json`;
  const mod = DICTS[path];
  const dict = mod?.default ?? {};
  dictCache.set(cacheKey, dict);
  return dict;
}

export function excelColToIndex(col: string): number {
  let idx = 0;
  for (let i = 0; i < col.length; i++) {
    const ch = col.charCodeAt(i);
    idx = idx * 26 + (ch - 65 + 1);
  }
  return idx - 1;
}

export function getArgByCol(args: string[] | undefined, col: string): string {
  if (!args || args.length === 0) return "";
  const i = excelColToIndex(col);
  if (i < 0 || i >= args.length) return "";
  const v = args[i];
  return v == null ? "" : String(v);
}

export function formatFact(
  fact: { kind: string; args?: string[] },
  lang: string
): { short: string; long: string } {
  const { ns, key } = parseKind(fact.kind);
  const dict = getDict(ns, lang);
  const args = fact.args ?? [];

  // �� �����L�[�� suffix�ieqLength �Ȃǁj�ň���
  const entry = dict[key] ?? dict["template"];
  if (!entry) {
    const joined = args.map((v) => (v == null ? "" : String(v))).join(",");
    return { short: `${fact.kind}(${joined})`, long: `${fact.kind}(${joined})` };
  }

  const applyTemplate = (t: string) => {
    if (!t || typeof t !== "string") return "";

    // �@ $*X : �ϒ��iX�̈ʒu�ȍ~��S�� join�j
    t = t.replace(/\$\*([A-Z]+)/g, (_, col: string) => {
      const start = excelColToIndex(col);
      if (start < 0 || start >= args.length) return "";
      return args.slice(start).map((v) => (v == null ? "" : String(v))).join(",");
    });

    // �A $X : �P��
    t = t.replace(/\$([A-Z]+)/g, (_, col: string) => getArgByCol(args, col));

    // �B @X : �G�X�P�[�v����
    t = t.replace(/@([A-Za-z0-9])/g, "$1");

    return t;
  };


  return { short: applyTemplate(entry.short), long: applyTemplate(entry.long) };
}

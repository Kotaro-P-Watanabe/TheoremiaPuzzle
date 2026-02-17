// src/index.ts
import { formatFact } from "./formatFact";
import type { Fact } from "./types";

// --- テスト入力 ---
const tests: Fact[] = [
  { kind: "geo.eqLength", args: ["P", "Q", "R", "S"] },
  { kind: "geo.eqAngle", args: ["A", "B", "C", "D", "E", "F"] },
  { kind: "geo.pointList", args: ["A", "B", "C"] },
  { kind: "geo.congruence", args: ["A", "B", "C", "D", "E", "F"] },
  { kind: "geo.unknownKind", args: ["X"] }
];

// --- テスト実行 ---
for (const f of tests) {
  const result = formatFact(f as any, "ja");
  console.log(`\n=== ${f.kind} ===`);
  console.log("short:", result.short);
  console.log("long :", result.long);
}

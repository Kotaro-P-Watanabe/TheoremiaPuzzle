// engine/scripts/smoke-inference.ts
// 実行方法の一例:
//  - ts-node がある場合: npx ts-node engine/scripts/smoke-inference.ts
//  - tsx を使う場合:     npx tsx engine/scripts/smoke-inference.ts
//  - tsc ビルド後:        node dist/scripts/smoke-inference.js

import { inference, loadRules } from "../src/index"; // <- パスは環境に合わせて
import type { Fact } from "../src/index";
import { loadRules } from "../src/loadRules";

function assertHasFact(facts: Fact[], target: Fact, msg: string) {
  const eq = (a: Fact, b: Fact) =>
    a.kind === b.kind &&
    a.args.length === b.args.length &&
    a.args.every((v, i) => v === b.args[i]);

  const ok = facts.some(f => eq(f, target));
  if (!ok) {
    console.error(`[FAIL] ${msg}
  Expected: ${JSON.stringify(target)}
  Output:   ${JSON.stringify(facts, null, 2)}`);
    process.exit(1);
  } else {
    console.log(`[OK] ${msg}`);
  }
}

function printFacts(label: string, facts: Fact[]) {
  console.log(`\n${label} (count=${facts.length})`);
  for (const f of facts) console.log(`- ${f.kind}(${f.args.join(",")})`);
}

async function main() {
  // ---- Test 1: SSS合同 → congruence(ABC, ACB) ----
  const facts1: Fact[] = [
    { kind: "geo.eqLength", args: ["A", "B", "A", "C"] }, // AB = AC
    { kind: "geo.eqLength", args: ["B", "C", "B", "C"] }, // BC = BC (反射)
    { kind: "geo.eqLength", args: ["A", "C", "A", "B"] }, // AC = AB
  ];
  const rules1 = loadRules(["geo.sssCongruence"]);
  const out1 = inference(facts1, rules1, { mode: "once", requireUseAllInputFacts: true });
  printFacts("Test1 output", out1);
  assertHasFact(
    out1,
    { kind: "geo.congruence", args: ["A", "B", "C", "A", "C", "B"] },
    "SSS → congruence(ABC,ACB)"
  );

  // ---- Test 2: congruence → eqAngle 3本のうち ∠ABC = ∠ACB を確認 ----
  const facts2: Fact[] = [
    { kind: "geo.congruence", args: ["A", "B", "C", "A", "C", "B"] },
  ];
  const rules2 = loadRules(["geo.congruenceImpliesEqAngle3"]);
  const out2 = inference(facts2, rules2, { mode: "once", requireUseAllInputFacts: true });
  printFacts("Test2 output", out2);
  assertHasFact(
    out2,
    { kind: "geo.eqAngle", args: ["A", "B", "C", "A", "C", "B"] },
    "congruence → eqAngle(∠ABC = ∠ACB)"
  );

  // ---- Test 3: 連鎖実行（pointList から反射長さ生成 → SSS → 角相等）----
  const facts3: Fact[] = [
    { kind: "geo.eqLength", args: ["A", "B", "A", "C"] }, // AB = AC
    { kind: "geo.pointList", args: ["A", "B", "C"] },     // 反射律ジェネレータ用
  ];
  const rules3 = loadRules([
    "geo.reflexiveLength",
    "geo.sssCongruence",
    "geo.congruenceImpliesEqAngle3",
  ]);
  const out3 = inference(facts3, rules3, { mode: "chain" });
  printFacts("Test3 output", out3);
  assertHasFact(
    out3,
    { kind: "geo.eqAngle", args: ["A", "B", "C", "A", "C", "B"] },
    "chain → eqAngle(∠ABC = ∠ACB)"
  );

  console.log("\nAll smoke tests passed ✅");
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

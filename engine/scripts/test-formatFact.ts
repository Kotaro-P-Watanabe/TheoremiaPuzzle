import { formatFact } from "../src/formatFact.js";

const tests = [
  {
    kind: "geo.eqLength",
    args: { A: "P", B: "Q", C: "R", D: "S" },
  },
  {
    kind: "geo.eqAngle",
    args: { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F" },
  },
  {
    kind: "geo.pointList",
    args: { A: ["A", "B", "C"] },
  },
  {
    kind: "geo.unknownKind",
    args: { A: "X" },
  },
];

for (const f of tests) {
  const res = formatFact(f, "ja");
  console.log(`\n--- ${f.kind} ---`);
  console.log("short:", res.short);
  console.log("long :", res.long);
}

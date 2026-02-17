import type { Fact, Term } from "./types";

const normSeg = (p: Term, q: Term): [Term, Term] => (p < q ? [p, q] : [q, p]);

const normalizeEqLength = (args: Term[]): Term[] => {
  const [a, b, c, d] = args;
  const [p1, q1] = normSeg(a, b);
  const [p2, q2] = normSeg(c, d);
  const left = `${p1},${q1}`;
  const right = `${p2},${q2}`;
  return left <= right ? [p1, q1, p2, q2] : [p2, q2, p1, q1];
};

const normalizeEqAngle = (args: Term[]): Term[] => {
  const [a, b, c, d, e, f] = args;
  const left = `${a},${b},${c}`;
  const right = `${d},${e},${f}`;
  return left <= right ? [a, b, c, d, e, f] : [d, e, f, a, b, c];
};

export const normalizeFact = (f: Fact): Fact => {
  if (f.kind === "geo.eqLength" && f.args.length === 4) {
    return { kind: f.kind, args: normalizeEqLength(f.args) };
  }
  if (f.kind === "geo.eqAngle" && f.args.length === 6) {
    return { kind: f.kind, args: normalizeEqAngle(f.args) };
  }
  return f; // congruence, pointList はそのまま
};

export const factKey = (f: Fact): string => {
  const nf = normalizeFact(f);
  return `${nf.kind}:${JSON.stringify(nf.args)}`;
};

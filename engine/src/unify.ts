// src/unify.ts
import type { Fact, Subst, Term } from "./types";
import { normalizeFact } from "./normalize";

const isSplat = (t: Term) => typeof t === "string" && t.startsWith("$*");
const isVar   = (t: Term) => typeof t === "string" && t.startsWith("$") && !isSplat(t);

const cloneSubst = (s: Subst): Subst => ({
  scalar: new Map(s.scalar),
  list: new Map(s.list),
});

const bindScalar = (s: Subst, v: string, value: Term): Subst | null => {
  const cur = s.scalar.get(v);
  if (cur === undefined) { const next = cloneSubst(s); next.scalar.set(v, value); return next; }
  return cur === value ? s : null;
};

const bindSplat = (s: Subst, v: string, values: Term[]): Subst | null => {
  const cur = s.list.get(v);
  if (cur === undefined) { const next = cloneSubst(s); next.list.set(v, values); return next; }
  if (cur.length !== values.length) return null;
  for (let i = 0; i < cur.length; i++) if (cur[i] !== values[i]) return null;
  return s;
};

export const unifyArgs = (pattern: Term[], actual: Term[], s: Subst): Subst | null => {
  const splatIdx = pattern.findIndex(isSplat);

  if (splatIdx < 0) {
    if (pattern.length !== actual.length) return null;
    let cur: Subst | null = s;
    for (let i = 0; i < pattern.length; i++) {
      const p = pattern[i], a = actual[i];
      if (isVar(p)) cur = bindScalar(cur!, p, a);
      else if (p !== a) return null;
      if (!cur) return null;
    }
    return cur;
  }

  const pre = pattern.slice(0, splatIdx);
  const post = pattern.slice(splatIdx + 1);
  if (actual.length < pre.length + post.length) return null;

  let cur: Subst | null = s;

  // prefix
  for (let i = 0; i < pre.length; i++) {
    const p = pre[i], a = actual[i];
    if (isVar(p)) cur = bindScalar(cur!, p, a);
    else if (p !== a) return null;
    if (!cur) return null;
  }

  // suffix
  const postStart = actual.length - post.length;
  for (let i = 0; i < post.length; i++) {
    const p = post[i], a = actual[postStart + i];
    if (isVar(p)) cur = bindScalar(cur!, p, a);
    else if (p !== a) return null;
    if (!cur) return null;
  }

  const splatVar = pattern[splatIdx];
  const rest = actual.slice(pre.length, postStart);
  return bindSplat(cur!, splatVar, rest);
};

export const unifyFact = (pattern: Fact, actualKnown: Fact, s: Subst): Subst | null => {
  if (pattern.kind !== actualKnown.kind) return null;
  const a = normalizeFact(actualKnown);

  // eqLength: 8-way symmetry (swap segment endpoints + swap pair order)
  if (pattern.kind === "geo.eqLength" && pattern.args.length === 4 && a.args.length === 4) {
    const [a1, a2, a3, a4] = a.args;
    const candidates: Term[][] = [
      [a1, a2, a3, a4],
      [a2, a1, a3, a4],
      [a1, a2, a4, a3],
      [a2, a1, a4, a3],
      [a3, a4, a1, a2],
      [a4, a3, a1, a2],
      [a3, a4, a2, a1],
      [a4, a3, a2, a1],
    ];
    for (const cand of candidates) {
      const res = unifyArgs(pattern.args, cand, s);
      if (res) return res;
    }
    return null;
  }

  // eqAngle: 2-way symmetry (swap the two angle triples)
  if (pattern.kind === "geo.eqAngle" && pattern.args.length === 6 && a.args.length === 6) {
    const [a1, a2, a3, a4, a5, a6] = a.args;
    const candidates: Term[][] = [
      [a1, a2, a3, a4, a5, a6],
      [a4, a5, a6, a1, a2, a3],
    ];
    for (const cand of candidates) {
      const res = unifyArgs(pattern.args, cand, s);
      if (res) return res;
    }
    return null;
  }

  // collinear: 2-way symmetry (full reversal: A,B,C <=> C,B,A)
  if (pattern.kind === "geo.collinear" && pattern.args.length === 3 && a.args.length === 3) {
    const [a1, a2, a3] = a.args;
    const candidates: Term[][] = [
      [a1, a2, a3],
      [a3, a2, a1],
    ];
    for (const cand of candidates) {
      const res = unifyArgs(pattern.args, cand, s);
      if (res) return res;
    }
    return null;
  }

  return unifyArgs(pattern.args, a.args, s);
};

export const applySubst = (tmpl: Fact, s: Subst): Fact | null => {
  const out: Term[] = [];
  for (const t of tmpl.args) {
    if (isVar(t)) {
      const v = s.scalar.get(t);
      if (v === undefined) return null;
      out.push(v);
    } else if (isSplat(t)) {
      return null;
    } else {
      out.push(t);
    }
  }
  return { kind: tmpl.kind, args: out };
};

export const emptySubst = (): Subst => ({ scalar: new Map(), list: new Map() });

// src/loadRules.ts
import { readFileSync } from "fs";
import { join } from "path";
import type { Rule } from "./types";

// ƒ‹[ƒ‹ID "geo.sssCongruence" ¨ "rules/geo/sssCongruence.json"
const ruleIdToPath = (id: string) =>
  join(process.cwd(), "rules", id.replace(/\./g, "/") + ".json");

export function loadRules(ruleIds: string[]): Rule[] {
  return ruleIds.map((id) => {
    const p = ruleIdToPath(id);
    const json = JSON.parse(readFileSync(p, "utf-8"));
    return json as Rule;
  });
}

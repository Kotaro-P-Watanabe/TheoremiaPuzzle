import type { Fact, Rule, InferenceOptions, Subst } from "./types";
import { factKey, normalizeFact } from "./normalize";
import { unifyFact, applySubst, emptySubst } from "./unify";
import { detectContradiction } from "./contradiction";
import { HypothesisStack } from "./hypothesis";

/**
 * R1�i���˗��W�F�l���[�^�j
 *   pointList(A,B,C,...) ����S�Ă̖������� XY �ɂ��� eqLength(X,Y,X,Y) �𐶐�
 */
function applyReflexiveGenerator(subs: Subst[]): Fact[] {
  const out: Fact[] = [];
  for (const s of subs) {
    const pts = s.list.get("$*P");
    if (!pts || pts.length < 2) continue;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const X = pts[i];
        const Y = pts[j];
        out.push({ kind: "geo.eqLength", args: [X, Y, X, Y] });
      }
    }
  }
  return out;
}

/**
 * 角の反射律ジェネレータ
 *   pointList(A,B,C,...) から全ての角の組み合わせについて eqAngle(X,Y,Z,X,Y,Z) を生成
 */
function applyReflexiveAngleGenerator(subs: Subst[]): Fact[] {
  const out: Fact[] = [];
  for (const s of subs) {
    const pts = s.list.get("$*P");
    if (!pts || pts.length < 3) continue;
    // 3点の組み合わせで角を生成（中心点を真ん中に）
    for (let i = 0; i < pts.length; i++) {
      for (let j = 0; j < pts.length; j++) {
        for (let k = 0; k < pts.length; k++) {
          if (i !== j && j !== k && i !== k) {
            const X = pts[i];
            const Y = pts[j]; // 中心点
            const Z = pts[k];
            out.push({ kind: "geo.eqAngle", args: [X, Y, Z, X, Y, Z] });
          }
        }
      }
    }
  }
  return out;
}

/** �ʏ탋�[���i���_�e���v�� �~ �u���j�̓K�p */
function applyStandardRule(rule: Extract<Rule, { conclusions: any }>, subs: Subst[]): Fact[] {
  const out: Fact[] = [];
  for (const s of subs) {
    for (const tmpl of (rule as any).conclusions as Fact[]) {
      const f = applySubst(tmpl, s);
      if (f) out.push(f);
    }
  }
  return out;
}

/** �ǂ̊��m�������g�������i�C���f�b�N�X�j���L�^����}�b�` */
type Match = { subst: Subst; usedIdx: number[] };

/** �v���~�X�z��ɑ΂���o�b�N�g���b�N�ƍ��i���j�t�B�P�[�V�����j */
function findAllSubstitutions(premises: Fact[], factPool: Fact[]): Match[] {
  const results: Match[] = [];
  const dfs = (idx: number, s: Subst, usedIdx: number[]) => {
    if (idx === premises.length) {
      results.push({ subst: s, usedIdx });
      return;
    }
    const pat = premises[idx];
    for (let i = 0; i < factPool.length; i++) {
      const s2 = unifyFact(pat, factPool[i], s);
      if (s2) dfs(idx + 1, s2, usedIdx.concat(i));
    }
  };
  dfs(0, emptySubst(), []);
  return results;
}

/** ���[���ɑΉ�����uuse.*�v�̃L�[�i�J�e�S���[�j�𐄒肷�� */
function getRuleCategoryKey(rule: Rule): string | null {
  const anyRule = rule as any;
  // ���� id/name ������΂�����g��
  if (typeof anyRule.id === "string" && anyRule.id) return anyRule.id;
  if (typeof anyRule.name === "string" && anyRule.name) return anyRule.name;
  // ���m�̃W�F�l���[�^�� kind ���琄��
  if (anyRule.kind === "generator/pairwiseReflexiveEqLength") return "geo.reflexiveLength";
  if (anyRule.kind === "generator/pairwiseReflexiveEqAngle") return "geo.reflexiveAngle";
  return null;
}

/**
 * ����API�F�O�������_
 * - ���͎����݂̂��ޗ��ɐ��_�i�X�R�[�v�@�\�͖����j
 * - �Ԃ�͐V�K���oFact�̔z��iincludeKnown�Ŋ��m���܂߂���j
 * - mode:
 *    - "once": 1���E���h����
 *    - "chain": �����܂ŁimaxRounds�ŏ���j
 * - requireUseAllInputFacts�ionce�����j:
 *    �u���[�U�[�����͂������ׂĂ̎����v���g�����}�b�`�̂ݍ̗p�B
 *    �� use.* �̓��j�t�B�P�[�V������͎g���Ȃ����߁A
 *       �g���Y���[���̃J�e�S���[ use.* �����͂Ɋ܂܂�Ă���h�ꍇ��
 *       ���� use.* ���w�g��ꂽ�x�ƌ��Ȃ��B
 */
export function inference(inputFacts: Fact[], rules: Rule[], opts: InferenceOptions = {}): Fact[] {
  const mode = opts.mode ?? "chain";
  const maxRounds = mode === "once" ? 1 : opts.maxRounds ?? Number.POSITIVE_INFINITY;
  const expandWithDerived = opts.expandScopeWithDerived ?? true;
  const requireAll = !!opts.requireUseAllInputFacts;

  // ���m�i���́j�𐳋K�����A�L�[�W����p��
  const knownFacts: Fact[] = inputFacts.map(normalizeFact);
  const knownKeys: string[] = knownFacts.map((f) => factKey(f));
  const knownSet = new Set<string>(knownKeys);

  // �O��v�[���i���̎����ł͊��m�̂݁j
  let factPool: Fact[] = [...knownFacts];

  const out: Fact[] = [];
  const outSet = new Set<string>();

  let rounds = 0;
  let updated = true;

  while (updated && rounds < maxRounds) {
    updated = false;
    const newlyDerived: Fact[] = [];

    for (const rule of rules) {
      const catKey = getRuleCategoryKey(rule); // ��: "geo.reflexiveLength"
      const matches = findAllSubstitutions((rule as any).premises, factPool); // Match[]

      for (const m of matches) {
        const ruleKind = (rule as any).kind;
        const candidates: Fact[] =
          ruleKind === "generator/pairwiseReflexiveEqLength"
            ? applyReflexiveGenerator([m.subst])
            : ruleKind === "generator/pairwiseReflexiveEqAngle"
            ? applyReflexiveAngleGenerator([m.subst])
            : applyStandardRule(rule as any, [m.subst]);

        // ===== �K�v�\���t�B���^�i�S���͂��g�������j =====
        const pass = (): boolean => {
          if (!(mode === "once" && requireAll)) return true;

          // 1) �ڕW�F���[�U�[���͂́g�S�L�[�h
          const targetKeys = new Set<string>(knownKeys);

          // 2) ���ۂɁu�g�����v���͂̃L�[�W���i���j�t�B�P�[�V�����Ŏg��ꂽ���j
          const usedKeys = new Set<string>();
          for (const i of m.usedIdx) {
            const k = factKey(factPool[i]);
            if (knownSet.has(k)) usedKeys.add(k); // ���͈ȊO�i���o�ς݁j�͏��O
          }

          // 3) use.* �͑O��Ɍ���Ȃ��̂ŁA���݂̃��[���ɑΉ����� use.* ��
          //    ���͂Ɋ܂܂�Ă���΁u�g�����v�ƌ��Ȃ�
          if (catKey) {
            for (const f of knownFacts) {
              if (f.kind === `use.${catKey}`) {
                usedKeys.add(factKey(f));
              }
            }
          }

          // 4) ���S��v�i�ߕs���Ȃ��j�ō��i
          if (usedKeys.size !== targetKeys.size) return false;
          for (const k of targetKeys) if (!usedKeys.has(k)) return false;
          return true;
        };

        for (const f of candidates) {
          const nf = normalizeFact(f);
          const k = factKey(nf);
          const isKnown = knownSet.has(k);

          if (pass() && (opts.includeKnown || !isKnown) && !outSet.has(k)) {
            // 来歴追跡: derivedFromを設定
            nf.derivedFrom = {
              type: "inference",
              premises: m.usedIdx.map(i => factPool[i]),
              ruleId: catKey || (rule as any).id || "unknown",
            };

            outSet.add(k);
            out.push(nf);
            newlyDerived.push(nf);
            knownSet.add(k);
            updated = true;

            // 仮定スタックに記録（仮定から導出された場合）
            if (opts.assumptions && nf.derivedFrom.premises.length > 0) {
              const hypStack = new HypothesisStack();
              // 既存の仮定を復元
              if (opts.assumptions) {
                for (const assumption of opts.assumptions) {
                  hypStack.addAssumption(assumption.fact, assumption.parentId);
                }
              }
              // 前提factから最も近い仮定を探す
              for (const premise of nf.derivedFrom.premises) {
                const assumptionId = hypStack.findClosestAssumption(premise);
                if (assumptionId) {
                  hypStack.recordDerivedFact(assumptionId, k);
                  break;
                }
              }
            }
          }
        }
      }
    }

    if (updated && expandWithDerived) {
      factPool = factPool.concat(newlyDerived);
    }

    // ラウンド終了後に矛盾検出
    if (opts.onContradiction) {
      const contradictingFacts = detectContradiction(factPool);
      if (contradictingFacts) {
        // 仮定スタックから最も近い仮定を見つける
        const hypStack = new HypothesisStack();
        if (opts.assumptions) {
          for (const assumption of opts.assumptions) {
            hypStack.addAssumption(assumption.fact, assumption.parentId);
          }
        }
        const relatedAssumption = hypStack.findClosestAssumption(contradictingFacts[0]) || "";

        opts.onContradiction({
          type: "simple", // TODO: より詳細な分類
          facts: contradictingFacts,
          relatedAssumption,
        });
      }
    }

    rounds++;
    if (mode === "once") break;
  }

  return out;
}

// ./puzzle/src/seed.ts
// オリジナルパズル: 二等辺三角形ABCで AB=AC のとき ∠ABC = ∠ACB を証明する
//
// 解法（SSS合同）:
//   1. 線分反射律 → BC = CB
//   2. SSS合同 (AB=AC, BC=CB, AC=AB) → △ABC ≡ △ACB
//   3. 合同の対応角相等 → ∠ABC = ∠ACB
import type { Proposition } from './types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_reflex',        kind: 'D', title: 'geo.reflexiveLength' },
  { id: 'D_sss',           kind: 'D', title: 'geo.sssCongruence' },
  { id: 'D_angEq',         kind: 'D', title: 'geo.congruenceImpliesEqAngle3' },
  { id: 'D_collinearAng',  kind: 'D', title: 'geo.angleOnCollinear' },

  // --- 仮定 ---
  // 二等辺三角形 AB = AC
  { id: 'H_eqAB_AC', kind: 'H',
    title: 'ABとACの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['A','B','A','C'] } },

  // 点集合（反射律の生成に使用）
  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C}',
    atom: { kind: 'geo.pointList', args: ['A','B','C'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '角ABCと角ACBの大きさが等しい',
  body: '最終的に示したい結論',
  atom: { kind: 'geo.eqAngle', args: ['A','B','C','A','C','B'] }
};

// パズル側からエンジンへ渡す「利用ルールのホワイトリスト」
export const seedRules = [
  'geo.reflexiveLength',
  'geo.sssCongruence',
  'geo.congruenceImpliesEqAngle3',
  'geo.angleOnCollinear',
];

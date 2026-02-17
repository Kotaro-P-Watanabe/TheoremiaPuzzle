// パズル05: 合同な三角形の対応する辺が等しい
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_congLen', kind: 'D', title: 'geo.congruenceImpliesEqLength' },

  // --- 仮定 ---
  // △ABC ≡ △DEF
  { id: 'H_congruent', kind: 'H',
    title: '三角形ABCと三角形DEFは合同',
    atom: { kind: 'geo.congruence', args: ['A','B','C','D','E','F'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D,E,F}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D','E','F'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: 'ABとDEの長さが等しい',
  body: '合同な三角形の対応する辺は等しい',
  atom: { kind: 'geo.eqLength', args: ['A','B','D','E'] }
};

export const seedRules = [
  'geo.congruenceImpliesEqLength',
];

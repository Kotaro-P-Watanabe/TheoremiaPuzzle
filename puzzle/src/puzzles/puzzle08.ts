// パズル08: ASA合同を使った証明
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_reflex', kind: 'D', title: 'geo.reflexiveLength' },
  { id: 'D_reflexAng', kind: 'D', title: 'geo.reflexiveAngle' },
  { id: 'D_asa', kind: 'D', title: 'geo.asaCongruence' },
  { id: 'D_congLen', kind: 'D', title: 'geo.congruenceImpliesEqLength' },

  // --- 仮定 ---
  // △ABCと△DEFで、∠ABC=∠DEF, BC=EF, ∠BCA=∠EFD
  { id: 'H_ang1', kind: 'H',
    title: '角ABCと角DEFの大きさが等しい',
    atom: { kind: 'geo.eqAngle', args: ['A','B','C','D','E','F'] } },

  { id: 'H_BC_EF', kind: 'H',
    title: 'BCとEFの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['B','C','E','F'] } },

  { id: 'H_ang2', kind: 'H',
    title: '角BCAと角EFDの大きさが等しい',
    atom: { kind: 'geo.eqAngle', args: ['B','C','A','E','F','D'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D,E,F}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D','E','F'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: 'ABとDEの長さが等しい',
  body: 'ASA合同から対応する辺が等しい',
  atom: { kind: 'geo.eqLength', args: ['A','B','D','E'] }
};

export const seedRules = [
  'geo.reflexiveLength',
  'geo.reflexiveAngle',
  'geo.asaCongruence',
  'geo.congruenceImpliesEqLength',
];

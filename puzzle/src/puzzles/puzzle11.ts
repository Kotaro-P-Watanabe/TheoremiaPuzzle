// パズル11: 複合的な証明（SSS合同→対応する角が等しい→二等辺三角形）
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_reflex', kind: 'D', title: 'geo.reflexiveLength' },
  { id: 'D_sss', kind: 'D', title: 'geo.sssCongruence' },
  { id: 'D_congAng', kind: 'D', title: 'geo.congruenceImpliesEqAngle3' },
  { id: 'D_eqAngIso', kind: 'D', title: 'geo.equalAnglesIsosceles' },

  // --- 仮定 ---
  // △ABCと△DEFで、AB=DE, BC=EF, CA=FD
  { id: 'H_AB_DE', kind: 'H',
    title: 'ABとDEの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['A','B','D','E'] } },

  { id: 'H_BC_EF', kind: 'H',
    title: 'BCとEFの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['B','C','E','F'] } },

  { id: 'H_CA_FD', kind: 'H',
    title: 'CAとFDの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['C','A','F','D'] } },

  // △DEFは∠DEF=∠DFEの二等辺三角形になることを示す準備
  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D,E,F}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D','E','F'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '角DEFと角DFEの大きさが等しい',
  body: 'SSS合同から対応する角が等しいことを利用',
  atom: { kind: 'geo.eqAngle', args: ['D','E','F','D','F','E'] }
};

export const seedRules = [
  'geo.reflexiveLength',
  'geo.sssCongruence',
  'geo.congruenceImpliesEqAngle3',
  'geo.equalAnglesIsosceles',
];

// パズル07: SAS合同を使った証明
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_reflex', kind: 'D', title: 'geo.reflexiveLength' },
  { id: 'D_reflexAng', kind: 'D', title: 'geo.reflexiveAngle' },
  { id: 'D_sas', kind: 'D', title: 'geo.sasCongruence' },
  { id: 'D_congAng', kind: 'D', title: 'geo.congruenceImpliesEqAngle3' },

  // --- 仮定 ---
  // △ABCと△DEFで、AB=DE, ∠ABC=∠DEF, BC=EF
  { id: 'H_AB_DE', kind: 'H',
    title: 'ABとDEの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['A','B','D','E'] } },

  { id: 'H_ang_eq', kind: 'H',
    title: '角ABCと角DEFの大きさが等しい',
    atom: { kind: 'geo.eqAngle', args: ['A','B','C','D','E','F'] } },

  { id: 'H_BC_EF', kind: 'H',
    title: 'BCとEFの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['B','C','E','F'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D,E,F}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D','E','F'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '角BACと角EDFの大きさが等しい',
  body: 'SAS合同から対応する角が等しい',
  atom: { kind: 'geo.eqAngle', args: ['B','A','C','E','D','F'] }
};

export const seedRules = [
  'geo.reflexiveLength',
  'geo.reflexiveAngle',
  'geo.sasCongruence',
  'geo.congruenceImpliesEqAngle3',
];

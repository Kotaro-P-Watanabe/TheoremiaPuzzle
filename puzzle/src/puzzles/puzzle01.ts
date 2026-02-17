// パズル01: 正三角形の3つの角が等しいことを証明
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_isoBase', kind: 'D', title: 'geo.isoscelesBaseAngles' },

  // --- 仮定 ---
  // 正三角形（3辺がすべて等しい）
  { id: 'H_AB_BC', kind: 'H',
    title: 'ABとBCの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['A','B','B','C'] } },

  { id: 'H_BC_CA', kind: 'H',
    title: 'BCとCAの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['B','C','C','A'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C}',
    atom: { kind: 'geo.pointList', args: ['A','B','C'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '角BACと角ABCの大きさが等しい',
  body: '正三角形の3つの角が等しい（その1）',
  atom: { kind: 'geo.eqAngle', args: ['B','A','C','A','B','C'] }
};

export const seedRules = [
  'geo.isoscelesBaseAngles',
];

// パズル04: 等角対等辺（2つの角が等しければ二等辺三角形）
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_eqAngIso', kind: 'D', title: 'geo.equalAnglesIsosceles' },

  // --- 仮定 ---
  // 三角形ABCで∠ABC = ∠ACB
  { id: 'H_eqAng', kind: 'H',
    title: '角ABCと角ACBの大きさが等しい',
    atom: { kind: 'geo.eqAngle', args: ['A','B','C','A','C','B'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C}',
    atom: { kind: 'geo.pointList', args: ['A','B','C'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: 'ABとACの長さが等しい',
  body: '2つの角が等しければ、対辺も等しい',
  atom: { kind: 'geo.eqLength', args: ['A','B','A','C'] }
};

export const seedRules = [
  'geo.equalAnglesIsosceles',
];

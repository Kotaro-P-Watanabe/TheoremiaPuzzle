// パズル10: 菱形の対角線は垂直に交わる
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_rhombDiag', kind: 'D', title: 'geo.rhombusDiagonalsPerpendicular' },

  // --- 仮定 ---
  // ABCDは菱形
  { id: 'H_rhombus', kind: 'H',
    title: 'ABCDは菱形',
    atom: { kind: 'geo.rhombus', args: ['A','B','C','D'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '対角線ACと対角線BDは垂直',
  body: '菱形の対角線は垂直に交わる',
  atom: { kind: 'geo.perpendicular', args: ['A','C','B','D'] }
};

export const seedRules = [
  'geo.rhombusDiagonalsPerpendicular',
];

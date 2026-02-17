// パズル02: 平行四辺形の対辺が等しいことを証明
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_parOpp', kind: 'D', title: 'geo.parallelogramOppositeSides' },

  // --- 仮定 ---
  // 平行四辺形ABCD
  { id: 'H_parallelogram', kind: 'H',
    title: 'ABCDは平行四辺形',
    atom: { kind: 'geo.parallelogram', args: ['A','B','C','D'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: 'ABとCDの長さが等しい',
  body: '平行四辺形の対辺は等しい',
  atom: { kind: 'geo.eqLength', args: ['A','B','C','D'] }
};

export const seedRules = [
  'geo.parallelogramOppositeSides',
];

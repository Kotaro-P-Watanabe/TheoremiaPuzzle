// パズル06: 対頂角が等しい
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_vertical', kind: 'D', title: 'geo.verticalAnglesEqual' },

  // --- 仮定 ---
  // ∠AOBと∠CODは対頂角
  { id: 'H_vertical', kind: 'H',
    title: '角AOBと角CODは対頂角',
    atom: { kind: 'geo.verticalAngles', args: ['A','O','B','C','O','D'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,D,O}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','D','O'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '角AOBと角CODの大きさが等しい',
  body: '対頂角は等しい',
  atom: { kind: 'geo.eqAngle', args: ['A','O','B','C','O','D'] }
};

export const seedRules = [
  'geo.verticalAnglesEqual',
];

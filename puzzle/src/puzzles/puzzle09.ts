// パズル09: 二等辺三角形の底角が等しい（直接定理を使う）
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_isoBase', kind: 'D', title: 'geo.isoscelesBaseAngles' },

  // --- 仮定 ---
  // 二等辺三角形（PQ = PR）
  { id: 'H_PQ_PR', kind: 'H',
    title: 'PQとPRの長さが等しい',
    atom: { kind: 'geo.eqLength', args: ['P','Q','P','R'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{P,Q,R}',
    atom: { kind: 'geo.pointList', args: ['P','Q','R'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '角PQRと角PRQの大きさが等しい',
  body: '二等辺三角形の底角は等しい（直接証明）',
  atom: { kind: 'geo.eqAngle', args: ['P','Q','R','P','R','Q'] }
};

export const seedRules = [
  'geo.isoscelesBaseAngles',
];

// パズル12: 二等辺三角形の底角相等（BCの中点を使う別解 - HL合同）
// △ABCで AB=AC、M を BC の中点、AM ⊥ BC とする。
// HL合同 (斜辺+1辺) を用いて ∠ABM = ∠ACM を証明する。
import type { Proposition } from '../types';

export const seedPropositions: Proposition[] = [
  // --- 定理 ---
  { id: 'D_hl',     kind: 'D', title: 'geo.hlCongruence' },
  { id: 'D_angEq',  kind: 'D', title: 'geo.congruenceImpliesEqAngle3' },

  // --- 仮定 ---
  // 二等辺三角形の斜辺が等しい
  { id: 'H_AB_AC', kind: 'H',
    title: 'ABとACの長さが等しい（斜辺）',
    atom: { kind: 'geo.eqLength', args: ['A','B','A','C'] } },

  // M は BC の中点 → MB = MC
  { id: 'H_MB_MC', kind: 'H',
    title: 'MBとMCの長さが等しい（中点）',
    atom: { kind: 'geo.eqLength', args: ['M','B','M','C'] } },

  // AM ⊥ BC より ∠AMB = 90°
  { id: 'H_rtB', kind: 'H',
    title: '∠AMBは直角',
    atom: { kind: 'geo.rightAngle', args: ['A','M','B'] } },

  // AM ⊥ BC より ∠AMC = 90°
  { id: 'H_rtC', kind: 'H',
    title: '∠AMCは直角',
    atom: { kind: 'geo.rightAngle', args: ['A','M','C'] } },

  { id: 'H_points', kind: 'H',
    title: '点集合{A,B,C,M}',
    atom: { kind: 'geo.pointList', args: ['A','B','C','M'] } },
];

export const seedGoal: Proposition = {
  id: 'C_goal',
  kind: 'C',
  title: '∠ABM = ∠ACM（底角相等）',
  body: 'HL合同を使った二等辺三角形の底角相等',
  atom: { kind: 'geo.eqAngle', args: ['A','B','M','A','C','M'] }
};

export const seedRules = [
  'geo.hlCongruence',
  'geo.congruenceImpliesEqAngle3',
];

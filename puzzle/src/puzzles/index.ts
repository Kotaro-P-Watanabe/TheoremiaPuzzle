// パズルの一覧とメタデータ
import type { Proposition } from '../types';

import * as puzzle01 from './puzzle01';
import * as puzzle02 from './puzzle02';
import * as puzzle03 from './puzzle03';
import * as puzzle04 from './puzzle04';
import * as puzzle05 from './puzzle05';
import * as puzzle06 from './puzzle06';
import * as puzzle07 from './puzzle07';
import * as puzzle08 from './puzzle08';
import * as puzzle09 from './puzzle09';
import * as puzzle10 from './puzzle10';
import * as puzzle11 from './puzzle11';
import * as puzzle12 from './puzzle12';

export interface PuzzleDefinition {
  id: string;
  title: string;
  description: string;
  seedPropositions: Proposition[];
  seedGoal: Proposition;
  seedRules: string[];
}

export const puzzles: PuzzleDefinition[] = [
  {
    id: '01',
    title: '正三角形の3つの角',
    description: '正三角形の3つの角が等しいことを証明する',
    ...puzzle01
  },
  {
    id: '02',
    title: '平行四辺形の対辺',
    description: '平行四辺形の対辺が等しいことを証明する',
    ...puzzle02
  },
  {
    id: '03',
    title: '平行四辺形の対角',
    description: '平行四辺形の対角が等しいことを証明する',
    ...puzzle03
  },
  {
    id: '04',
    title: '等角対等辺',
    description: '2つの角が等しければ二等辺三角形であることを証明する',
    ...puzzle04
  },
  {
    id: '05',
    title: '合同と辺の相等',
    description: '合同な三角形の対応する辺が等しいことを証明する',
    ...puzzle05
  },
  {
    id: '06',
    title: '対頂角',
    description: '対頂角が等しいことを証明する',
    ...puzzle06
  },
  {
    id: '07',
    title: 'SAS合同',
    description: 'SAS合同条件を使って角が等しいことを証明する',
    ...puzzle07
  },
  {
    id: '08',
    title: 'ASA合同',
    description: 'ASA合同条件を使って辺が等しいことを証明する',
    ...puzzle08
  },
  {
    id: '09',
    title: '二等辺三角形の底角',
    description: '二等辺三角形の底角が等しいことを直接証明する',
    ...puzzle09
  },
  {
    id: '10',
    title: '菱形の対角線',
    description: '菱形の対角線が垂直に交わることを証明する',
    ...puzzle10
  },
  {
    id: '11',
    title: '複合証明',
    description: 'SSS合同から角の相等、そして二等辺三角形へ',
    ...puzzle11
  },
  {
    id: '12',
    title: '二等辺三角形の底角（HL合同・別解）',
    description: 'BCの中点MとHL合同を使って底角相等を証明する',
    ...puzzle12
  },
];

export function getPuzzleById(id: string): PuzzleDefinition | undefined {
  return puzzles.find(p => p.id === id);
}

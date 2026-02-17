// アクティブなパズルの選択
// パズルを切り替えるには、下記のインポート行のコメントを変更してください

// ===== パズル選択（1つだけコメントを外す） =====

// import * as puzzle from './puzzles/puzzle01'; // 01: 正三角形の3つの角
// import * as puzzle from './puzzles/puzzle02'; // 02: 平行四辺形の対辺
// import * as puzzle from './puzzles/puzzle03'; // 03: 平行四辺形の対角
// import * as puzzle from './puzzles/puzzle04'; // 04: 等角対等辺
// import * as puzzle from './puzzles/puzzle05'; // 05: 合同と辺の相等
// import * as puzzle from './puzzles/puzzle06'; // 06: 対頂角
// import * as puzzle from './puzzles/puzzle07'; // 07: SAS合同
// import * as puzzle from './puzzles/puzzle08'; // 08: ASA合同
// import * as puzzle from './puzzles/puzzle09'; // 09: 二等辺三角形の底角
// import * as puzzle from './puzzles/puzzle10'; // 10: 菱形の対角線
// import * as puzzle from './puzzles/puzzle11'; // 11: 複合証明

// デフォルト: 元のパズル（二等辺三角形の底角 - SSS合同経由）
import * as puzzle from './seed';

export const { seedPropositions, seedGoal, seedRules } = puzzle;

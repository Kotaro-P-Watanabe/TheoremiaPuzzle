# Theoremia

幾何学の定理を対話的に証明できるパズルゲームです。

## 概要

Theoriemiaは、選択した前提と推論規則を組み合わせて幾何学の定理を証明する、フォーマル定理証明パズルです。前提を選んでEnterを押すと推論エンジンが導出できる結論を提示し、ユーザーが結論を選択しながら証明を積み上げていきます。

## スクリーンショット

```
┌─────────────────────┬──────────────────────────────────────┐
│  命題パネル（左）   │  キャンバス（右）                    │
│                     │                                      │
│ □ AB = CD           │   [AB=CD] ──→ [SSS合同] ──→ [△≡△] │
│ □ BC = EF           │                                      │
│ ■ CA = FD           │  ドラッグで移動、ホイールでズーム   │
│                     │                                      │
└─────────────────────┴──────────────────────────────────────┘
                    ↓ ゴール: ∠ABC = ∠DEF を証明せよ
```

## 特徴

- **対話的な証明構築** — 命題を選択してEnterを押すだけで推論が進む
- **ビジュアルな証明グラフ** — PixiJSによる証明ステップのノード・エッジ表示
- **Undo/Redo対応** — 試行錯誤しながら証明を探索できる
- **19の幾何学定理** — SSS・SAS・ASA合同、平行四辺形、菱形など

## 技術スタック

| 領域 | 技術 |
|------|------|
| 推論エンジン | TypeScript（前向き連鎖推論） |
| フロントエンド | React 19 + Vite 7 |
| キャンバス描画 | PixiJS 8 |
| 言語 | TypeScript（strict mode） |
| パッケージ管理 | npm workspaces（モノレポ） |

## セットアップ

```bash
# リポジトリをクローン
git clone <repository-url>
cd Theoremia-puzzle

# 全ワークスペースの依存関係をインストール
npm install
```

## 起動方法

```bash
# 開発サーバーを起動（http://localhost:5173）
cd puzzle
npm run dev
```

### その他のコマンド

```bash
# エンジンのビルド
cd engine
npm run build

# エンジンの監視ビルド（開発中）
cd engine
npm run dev

# フロントエンドの本番ビルド
cd puzzle
npm run build

# Lintの実行
cd puzzle
npm run lint
```

## 操作方法

### キーボードショートカット

| キー | 操作 |
|------|------|
| `↑` / `↓` | 命題の移動 |
| `Space` | 命題の選択/解除 |
| `Enter` | 選択した命題で推論を実行 |
| `Q` | 証明完了を宣言 |
| `Ctrl+Z` | 元に戻す |
| `Ctrl+Y` | やり直す |
| `Ctrl+R` | パズルをリセット |

### キャンバス操作

| 操作 | 動作 |
|------|------|
| 空白領域をドラッグ | パン（移動） |
| ノードをドラッグ | ノードの移動 |
| ノードをクリック | ノードの選択 |
| ホイール | ズームイン/アウト |

## アーキテクチャ

```
Theoremia-puzzle/
├── engine/          # 推論エンジン（TypeScript）
│   ├── src/
│   │   ├── engine.ts          # 前向き連鎖推論エンジン
│   │   ├── unify.ts           # 単一化アルゴリズム
│   │   ├── types.ts           # コア型定義
│   │   └── index.browser.ts   # ブラウザ向けエントリポイント
│   └── rules/geo/             # 幾何学定理（JSONファイル）
│
└── puzzle/          # フロントエンドUI（React + PixiJS）
    └── src/
        ├── components/
        │   ├── PuzzleController.tsx  # ルートオーケストレータ
        │   ├── KnowledgePanel.tsx    # 命題リストサイドバー
        │   ├── CanvasPanel.tsx       # PixiJSキャンバス
        │   └── ConclusionPopup.tsx   # 推論結果モーダル
        ├── engineBridge.ts           # エンジンAPI抽象化層
        └── puzzles/                  # パズル設定ファイル
```

### データフロー

1. ユーザーが命題パネルで前提を選択
2. Enter → `handleInfer()` が推論エンジンを呼び出す
3. エンジンが前向き連鎖推論を実行し、導出可能な結論を返す
4. ユーザーが結論を選択
5. 選択した結論が命題パネルとキャンバスに追加される

## 開発者向け情報

### 新しいパズルの追加

1. `puzzle/src/puzzles/` に新しいファイルを作成
2. `seedPropositions`（初期命題）、`seedGoal`（証明目標）、`seedRules`（使用可能定理）を定義
3. `puzzle/src/activePuzzle.ts` でインポートを切り替えて確認

### 新しい定理の追加

`engine/rules/geo/` に以下の形式でJSONファイルを作成：

```json
{
  "id": "geo.ruleName",
  "premises": [
    { "kind": "geo.eqLength", "args": ["$A", "$B", "$C", "$D"] }
  ],
  "conclusions": [
    { "kind": "geo.congruence", "args": ["$A", "$B", "$C", "$D", "$E", "$F"] }
  ],
  "ja": {
    "short": "定理の短い名前",
    "long": "定理の詳細な説明"
  }
}
```

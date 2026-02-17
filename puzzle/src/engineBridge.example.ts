/**
 * engineBridge の使用例
 *
 * このファイルは TheoremiaEngineClient の使い方を示すサンプルコードです。
 * 実際のコードには含まれません。
 */

import { getEngine, TheoremiaEngineClient, type Fact } from "./engineBridge";

// ============================================================
// 例1: デフォルトインスタンスを使う（推奨）
// ============================================================
function example1() {
  const engine = getEngine("ja"); // 日本語で取得

  const facts: Fact[] = [
    { kind: "geo.eqLength", args: ["A", "B", "A", "C"] },
    { kind: "geo.pointList", args: ["A", "B", "C"] },
    { kind: "use.geo.reflexiveLength", args: [] },
  ];

  const ruleIds = ["geo.reflexiveLength"];

  // 推論実行
  const result = engine.runInference(facts, ruleIds, {
    mode: "once",
    requireUseAllInputFacts: true,
  });

  if (!result.success) {
    console.error("推論失敗:", result.error);
    return;
  }

  console.log("推論結果:", result.data);

  // 結果をフォーマット
  const formatted = engine.formatFacts(result.data);
  formatted.forEach((display) => {
    console.log(`タイトル: ${display.title}`);
    console.log(`詳細: ${display.body}`);
  });
}

// ============================================================
// 例2: 独自インスタンスを作成（言語切り替えが必要な場合）
// ============================================================
function example2() {
  const engineJa = new TheoremiaEngineClient("ja");
  const engineEn = new TheoremiaEngineClient("en");

  const fact: Fact = {
    kind: "geo.eqLength",
    args: ["A", "B", "C", "D"],
  };

  // 日本語でフォーマット
  const jaDisplay = engineJa.formatFact(fact);
  console.log("日本語:", jaDisplay.title);

  // 英語でフォーマット
  const enDisplay = engineEn.formatFact(fact);
  console.log("English:", enDisplay.title);

  // 言語を動的に変更
  engineJa.setLocale("en");
  const newDisplay = engineJa.formatFact(fact);
  console.log("Changed to English:", newDisplay.title);
}

// ============================================================
// 例3: エラーハンドリング
// ============================================================
function example3() {
  const engine = getEngine();

  const facts: Fact[] = [
    { kind: "geo.eqLength", args: ["A", "B", "C", "D"] },
  ];

  // 存在しないルールIDを指定
  const result = engine.runInference(facts, ["non.existent.rule"]);

  if (!result.success) {
    // エラーメッセージを表示
    console.error("エラーが発生しました:", result.error);
    // ユーザーにフィードバック
    alert(`推論エラー: ${result.error}`);
    return;
  }

  // 成功時の処理
  console.log("推論成功:", result.data);
}

// ============================================================
// 例4: React コンポーネントでの使用
// ============================================================
/*
import React, { useMemo, useState } from "react";
import { getEngine, type Fact } from "./engineBridge";

function MyComponent() {
  const engine = useMemo(() => getEngine("ja"), []);
  const [results, setResults] = useState<Fact[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleInference = (facts: Fact[], ruleIds: string[]) => {
    const result = engine.runInference(facts, ruleIds, { mode: "once" });

    if (!result.success) {
      setError(result.error);
      setResults([]);
      return;
    }

    setError(null);
    setResults(result.data);
  };

  return (
    <div>
      {error && <div className="error">{error}</div>}
      <ul>
        {results.map((fact, i) => {
          const display = engine.formatFact(fact);
          return (
            <li key={i}>
              <strong>{display.title}</strong>
              <p>{display.body}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
*/

// ============================================================
// 例5: キャッシュ管理
// ============================================================
function example5() {
  const engine = getEngine();

  // ルールは自動的にキャッシュされる
  const result1 = engine.runInference(
    [{ kind: "geo.pointList", args: ["A", "B"] }],
    ["geo.reflexiveLength"]
  );

  // 同じルールIDの場合、キャッシュから取得される（高速）
  const result2 = engine.runInference(
    [{ kind: "geo.pointList", args: ["C", "D"] }],
    ["geo.reflexiveLength"]
  );

  // 必要に応じてキャッシュをクリア（通常は不要）
  engine.clearCache();
}

export {};

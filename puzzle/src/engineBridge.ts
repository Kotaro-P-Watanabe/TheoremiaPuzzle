// puzzle/src/engineBridge.ts
import { inference, loadRules, formatFact, formatRule } from "../../engine/src/index.browser";
import type { Fact, Rule, InferenceOptions } from "../../engine/src/types";

/**
 * Engine API の結果型 - 成功/失敗を明示的に扱う
 */
export type InferenceResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

/**
 * Fact の表示情報
 */
export interface FactDisplay {
  title: string;
  body: string;
}

/**
 * TheoremiaEngine のクライアントクラス
 * Puzzle 側からの唯一のエントリーポイントとして機能
 */
export class TheoremiaEngineClient {
  private locale: string;
  private rulesCache: Map<string, Rule[]> = new Map();

  constructor(locale: string = "ja") {
    this.locale = locale;
  }

  /**
   * ロケール設定を変更
   */
  setLocale(locale: string): void {
    this.locale = locale;
  }

  /**
   * ルールをロードしてキャッシュ
   */
  private loadRulesWithCache(ruleIds: string[]): InferenceResult<Rule[]> {
    try {
      const cacheKey = ruleIds.sort().join(",");

      if (this.rulesCache.has(cacheKey)) {
        return { success: true, data: this.rulesCache.get(cacheKey)! };
      }

      const rules = loadRules(ruleIds);
      this.rulesCache.set(cacheKey, rules);
      return { success: true, data: rules };
    } catch (error) {
      return {
        success: false,
        error: `Failed to load rules: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * 推論を実行
   */
  runInference(
    facts: Fact[],
    ruleIds: string[],
    opts?: InferenceOptions
  ): InferenceResult<Fact[]> {
    try {
      const rulesResult = this.loadRulesWithCache(ruleIds);
      if (!rulesResult.success) {
        return rulesResult;
      }

      const results = inference(facts, rulesResult.data, opts);
      return { success: true, data: results };
    } catch (error) {
      return {
        success: false,
        error: `Inference failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Fact を UI 表示用にフォーマット
   */
  formatFact(fact: Fact): FactDisplay {
    try {
      // use.<ruleId> のときは定理名で表示
      if (fact.kind.startsWith("use.")) {
        const ruleId = fact.kind.slice(4);
        const formatted = formatRule(ruleId, this.locale);
        return { title: formatted.short, body: formatted.long };
      }

      // 通常の事実は辞書翻訳
      const formatted = formatFact(
        { kind: fact.kind, args: fact.args ?? [] },
        this.locale
      );
      return { title: formatted.short, body: formatted.long };
    } catch (error) {
      // フォーマット失敗時はフォールバック
      const args = fact.args?.join(", ") ?? "";
      return {
        title: `${fact.kind}(${args})`,
        body: `Failed to format: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * 複数の Fact を一括フォーマット
   */
  formatFacts(facts: Fact[]): FactDisplay[] {
    return facts.map((fact) => this.formatFact(fact));
  }

  /**
   * キャッシュをクリア（テスト用など）
   */
  clearCache(): void {
    this.rulesCache.clear();
  }
}

// デフォルトインスタンス（シングルトン）
let defaultClient: TheoremiaEngineClient | null = null;

/**
 * デフォルトのエンジンクライアントを取得
 */
export function getEngine(locale: string = "ja"): TheoremiaEngineClient {
  if (!defaultClient) {
    defaultClient = new TheoremiaEngineClient(locale);
  }
  return defaultClient;
}

// 型を再エクスポート（puzzle 側は engine の型を直接使う）
export type { Fact, Rule, InferenceOptions, Term } from "../../engine/src/types";

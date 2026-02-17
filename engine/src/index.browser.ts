// engine/src/index.browser.ts

/**
 * Theoremia Engine - Browser API
 *
 * このモジュールはブラウザ環境専用のエントリーポイントです。
 * Node.js 環境では index.ts を使用してください。
 */

// Core inference engine
export { inference } from "./engine";

// Browser-specific rule loading (uses Vite's import.meta.glob)
export { loadRules } from "./loadRules.browser";

// Formatting utilities
export { formatFact } from "./formatFact.browser";
export { formatRule } from "./formatRule.browser";

// Type exports
export type { Fact, Rule, Term, InferenceOptions, Subst } from "./types";

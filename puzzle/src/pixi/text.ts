
import { Text } from "pixi.js";
import type { TextOptions } from "pixi.js";
import { getResolution } from "./config";

/**
 * 必ず resolution を付けた Text を返すラッパー。
 * 既存styleに resolution があれば尊重、無ければ付与。
 */
export function createText(text: string, style: Partial<TextOptions> = {}) {
  const opt: Partial<TextOptions> = {
    resolution: getResolution(),   // ★デフォルト解像度
    ...style,
  };
  return new Text(text, opt as any);
}

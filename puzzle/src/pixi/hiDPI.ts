// src/pixi/hiDPI.ts
import { Texture, Text } from "pixi.js";

/** 端末のDPR（少なくとも1） */
export const DPR = Math.max(1, Math.round(window.devicePixelRatio || 1));

/** Application 初期化ヘルパ（全画面で同じ解像度＆丸め挙動） */
export async function initHiDPI(app: any, opts: {
  width: number;
  height: number;
  backgroundColor?: number;
  antialias?: boolean;
}) {
  await app.init({
    width: opts.width,
    height: opts.height,
    backgroundColor: opts.backgroundColor ?? 0x0f0f13,
    antialias: opts.antialias ?? true,
    resolution: DPR,
  });
  // v8: renderer.roundPixels は any 経由で設定
  (app.renderer as any).roundPixels = true;
}

/** 高DPI対応 Text 生成（Pixi v8 仕様：optionsオブジェクト1つ） */
export function makeText(str: string, style?: Record<string, any>) {
  return new Text({ text: str, style });
}

/** 高DPIのタイルテクスチャ（正方格子）を生成：白地に黒線 */
export function makeGridTexture(cell = 40) {
  const canvas = document.createElement("canvas");
  // 実ピクセルは DPR 倍
  canvas.width  = cell * DPR;
  canvas.height = cell * DPR;

  const ctx = canvas.getContext("2d")!;
  // 仮想pxで描くためスケーリング
  ctx.scale(DPR, DPR);

  // 下地
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cell, cell);

  // 「ちょうど1px」を実現するため0.5pxに配置して描く
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0.5);    ctx.lineTo(cell, 0.5);   // 上辺
  ctx.moveTo(0.5, 0);    ctx.lineTo(0.5, cell);   // 左辺
  ctx.stroke();

  // v8: Texture.from に解像度オプションを渡さず、renderer の resolution を利用
  return Texture.from(canvas);
}

/** 線のにじみを避けるための座標丸め（任意） */
export function crisp(v: number) {
  // 0.5 オフセットを考慮しつつ最寄りのピクセル中心へ
  return Math.round(v) + 0.5;
}

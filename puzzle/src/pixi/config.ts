
// DPIの揺れ対策：上限/下限を設けたい場合はここで調整
export function getResolution() {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.min(dpr, 3)); // 例: 1〜3にクランプ
}

export const APP_BASE_OPTIONS = {
  width: 960,
  height: 600,
  backgroundColor: 0x0f0f13,
  antialias: true,
};

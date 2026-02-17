import { Application } from "pixi.js";
import { APP_BASE_OPTIONS, getResolution } from "./config";

export async function createPixiApp() {
  const app = new Application();
  await app.init({
    ...APP_BASE_OPTIONS,
    resolution: getResolution(),              // ★常にDPRで初期化
  });

  // DPI が変わったときに追従（ウィンドウズのスケーリング変更/ブラウザズームなど）
  let last = window.devicePixelRatio;
  const onResize = () => {
    const cur = window.devicePixelRatio;
    if (cur !== last) {
      last = cur;
      // v8: rendererの解像度を更新し、画面サイズを維持
      app.renderer.resolution = getResolution();
      app.renderer.resize(app.screen.width, app.screen.height);
    }
  };
  window.addEventListener("resize", onResize);

  // 呼び出し側で破棄できるように
  (app as any).__cleanupResolutionListener = () =>
    window.removeEventListener("resize", onResize);

  return app;
}

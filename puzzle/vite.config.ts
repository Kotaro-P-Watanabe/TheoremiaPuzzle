// puzzle/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // エンジンのブラウザ用エントリに紐づける
      "theoremia-engine": path.resolve(__dirname, "../engine/src/index.browser.ts"),
    },
  },
  server: {
    // 親ディレクトリ(../engine)のファイルを読み込めるよう許可
    fs: { allow: [path.resolve(__dirname, "..")] },
  },
});

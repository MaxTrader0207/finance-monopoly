import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 遊戲主程式拆成 src/game/NN-*.ts 多個檔案，建置時依檔名順序串接成「同一個模組」。
 * 這樣各檔仍共用同一組變數（和原本單檔完全相同的執行結果），之後可以逐步改成獨立模組。
 */
function gameParts(): Plugin {
  const ID = 'virtual:game', RID = '\0virtual-game.ts', DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'src/game');
  return {
    name: 'game-parts',
    resolveId(s) { return s === ID ? RID : null; },
    load(id) {
      if (id !== RID) return null;
      const files = fs.readdirSync(DIR).filter(f => /^\d{2}[a-z]?-.+\.ts$/.test(f)).sort();
      for (const f of files) this.addWatchFile(path.join(DIR, f));
      return files.map(f => `// ===== src/game/${f} =====\n` + fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^\/\/ @ts-nocheck[^\n]*\n/, '')).join('\n');
    },
    handleHotUpdate(ctx) {
      if (ctx.file.startsWith(DIR)) { ctx.server.ws.send({ type: 'full-reload' }); return []; }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [gameParts(), viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 100000000 },
});

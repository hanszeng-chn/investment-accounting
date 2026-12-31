import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

/**
 * After Vite builds the single-file bundle into dist/index.html,
 * emit ledger/assets/dashboard.html with the __LEDGER_DATA__ placeholder preserved
 * so ledger.py, ledger-cloud.mjs, and Netlify daily-update work identically.
 */
function emitLedgerTemplate(): Plugin {
  return {
    name: 'emit-ledger-template',
    closeBundle() {
      const distHtml = resolve(__dirname, 'dist/index.html');
      if (!existsSync(distHtml)) return;
      let html = readFileSync(distHtml, 'utf8');
      if (!html.includes('__LEDGER_DATA__')) {
        throw new Error('Missing __LEDGER_DATA__ placeholder in built index.html');
      }
      const outPath = resolve(__dirname, '../ledger/assets/dashboard.html');
      mkdirSync(dirname(outPath), { recursive: true });
      const banner = '<!-- Built by dashboard-ui (Vite + React + TypeScript). Edit dashboard-ui/src/ and run npm run build. -->\n';
      html = html.replace('<!doctype html>', '<!doctype html>\n' + banner.trimEnd());
      writeFileSync(outPath, html, 'utf8');
      console.log(`\n[emit-ledger-template] Wrote ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
    },
  };
}

/**
 * In `vite dev`, serve local ledger data from ../data/personal-investment/dashboard/index.html
 * at /__dev_ledger_data.json so developers get instant HMR with live real data.
 */
function devLedgerData(): Plugin {
  return {
    name: 'dev-ledger-data',
    configureServer(server) {
      server.middlewares.use('/__dev_ledger_data.json', (_req, res) => {
        try {
          const p = resolve(__dirname, '../data/personal-investment/dashboard/index.html');
          const html = readFileSync(p, 'utf8');
          const m = html.match(/<script id="ledger-data" type="application\/json">([\s\S]*?)<\/script>/);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(m ? m[1] : '{}');
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), viteSingleFile(), emitLedgerTemplate(), devLedgerData()],
  build: {
    target: 'es2019',
    cssTarget: 'safari13',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    outDir: 'dist',
    emptyOutDir: true,
  },
});

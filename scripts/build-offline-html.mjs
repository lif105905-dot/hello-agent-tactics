#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { build } from 'vite';

const ROOT = process.cwd();
const TMP_DIR = resolve(ROOT, '.offline-build-tmp');
const OUT_FILE = resolve(ROOT, process.argv[2] || 'presentation/hello-agent-tactics-offline.html');

function collectFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else out.push(full);
  }
  return out;
}

function buildOfflineAssetMap() {
  const publicDir = resolve(ROOT, 'public');
  const assetsDir = resolve(publicDir, 'assets');
  const files = collectFiles(assetsDir).filter((f) => /\.webp$/i.test(f)).sort();
  if (files.length === 0) {
    throw new Error('No WebP assets found under public/assets/.');
  }
  const map = {};
  for (const file of files) {
    const rel = relative(publicDir, file).split('\\').join('/');
    const b64 = readFileSync(file).toString('base64');
    map[rel] = `data:image/webp;base64,${b64}`;
  }
  return map;
}

async function main() {
  rmSync(TMP_DIR, { recursive: true, force: true });
  try {
    await build({
      configFile: resolve(ROOT, 'vite.config.ts'),
      root: ROOT,
      base: './',
      publicDir: false,
      logLevel: 'warn',
      build: {
        outDir: TMP_DIR,
        emptyOutDir: true,
        cssCodeSplit: false,
        assetsInlineLimit: 100_000_000,
        modulePreload: false,
        minify: 'esbuild',
        rollupOptions: {
          output: {
            format: 'iife',
            name: 'HelloAgentTacticsApp',
            inlineDynamicImports: true,
            entryFileNames: 'bundle.js',
            assetFileNames: 'bundle.[ext]',
          },
        },
      },
    });

    const outFiles = collectFiles(TMP_DIR);
    const jsFile = outFiles.find((f) => f.endsWith('.js'));
    const cssFiles = outFiles.filter((f) => f.endsWith('.css')).sort();
    if (!jsFile) throw new Error('Vite offline build did not emit a JS bundle.');

    const jsCode = readFileSync(jsFile, 'utf8').replace(/<\/script/gi, '<\\/script');
    const cssCode = cssFiles
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n')
      .replace(/<\/style/gi, '<\\/style');

    const assetMap = buildOfflineAssetMap();
    const assetJson = JSON.stringify(assetMap).replace(/<\/script/gi, '<\\/script');

    const srcIndex = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
    const titleMatch = srcIndex.match(/<title>([\s\S]*?)<\/title>/i);
    const bodyMatch = srcIndex.match(/<body([^>]*)>/i);
    const title = titleMatch ? titleMatch[1].trim() : 'Hello-Agent 弈境';
    const bodyAttrs = bodyMatch ? bodyMatch[1] : '';

    const html = [
      '<!doctype html>',
      '<html lang="zh-CN">',
      '  <head>',
      '    <meta charset="UTF-8" />',
      '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      '    <link rel="icon" href="data:," />',
      `    <title>${title}</title>`,
      `    <style>${cssCode}</style>`,
      '  </head>',
      `  <body${bodyAttrs}>`,
      '    <div id="root"></div>',
      `    <script>window.__OFFLINE_ASSETS__=${assetJson};</script>`,
      `    <script>${jsCode}</script>`,
      '  </body>',
      '</html>',
      '',
    ].join('\n');

    // Verify zero external resource tags remain
    const badTag = html.match(/<(?:script|link|img)[^>]+(?:src|href)=["'](?!data:)[^"']+["']/i);
    if (badTag) {
      throw new Error(`Offline bundle still contains external resource tag: ${badTag[0]}`);
    }

    mkdirSync(dirname(OUT_FILE), { recursive: true });
    writeFileSync(OUT_FILE, html, 'utf8');

    const sizeKB = (Buffer.byteLength(html) / 1024).toFixed(1);
    console.log(
      `[OFFLINE BUILD OK] ${relative(ROOT, OUT_FILE)} (${sizeKB} KB, ${Object.keys(assetMap).length} WebP assets inlined, classic IIFE script, zero external requests)`,
    );
  } finally {
    rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[OFFLINE BUILD FAILED]', err);
  process.exit(1);
});

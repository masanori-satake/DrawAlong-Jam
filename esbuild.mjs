import * as esbuild from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';

const testMode = process.argv.includes('--test');
const watch = process.argv.includes('--watch');

if (testMode) {
  const testFiles = fs.readdirSync('test').filter((f) => f.endsWith('.test.ts')).map((f) => path.join('test', f));
  await esbuild.build({ entryPoints: testFiles, outdir: 'dist-test', bundle: true, platform: 'node', format: 'cjs', target: 'node20', sourcemap: true });
  console.log('test build done');
} else {
  const ctx = await esbuild.context({
    entryPoints: { extension: 'src/extension.ts', webview: 'src/webview/main.ts' },
    outdir: 'dist', bundle: true, platform: 'node', format: 'cjs', target: 'node20',
    external: ['vscode'], sourcemap: true, minify: true,
  });
  // The webview bundle runs in the browser; rebuild it for that platform.
  const webCtx = await esbuild.context({
    entryPoints: ['src/webview/main.ts'], outfile: 'dist/webview.js',
    bundle: true, platform: 'browser', format: 'iife', target: 'es2022', sourcemap: false, minify: true,
  });
  if (watch) { await ctx.watch(); await webCtx.watch(); console.log('watching...'); }
  else { await ctx.rebuild(); await ctx.dispose(); await webCtx.rebuild(); await webCtx.dispose(); console.log('build done'); }
}

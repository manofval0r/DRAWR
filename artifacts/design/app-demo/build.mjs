// node build.mjs: bundles the app's real Far Field components into dist/ for the demo page and for quick screenshots
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path';
const here = import.meta.dirname, root = path.resolve(here, '../../..'), mobile = path.join(root, 'apps/mobile');
const eb = fs.readdirSync(path.join(root, 'node_modules/.pnpm')).find((d) => d.startsWith('esbuild@'));
const { build } = createRequire(import.meta.url)(path.join(root, 'node_modules/.pnpm', eb, 'node_modules/esbuild'));
const stub = { 'expo-router': 'router', 'expo-haptics': 'haptics', 'expo-audio': 'empty', 'expo-asset': 'empty', 'expo-updates': 'empty', 'expo-constants': 'empty', '@react-native/assets-registry/registry': 'empty', '@react-native-async-storage/async-storage': 'storage' };
await build({
  entryPoints: { app: path.join(here, 'entry.tsx') }, outdir: path.join(here, 'dist'), bundle: true, format: 'iife', jsx: 'automatic', target: 'es2020', nodePaths: [path.join(mobile, 'node_modules')],
  loader: { '.ttf': 'file', '.mp3': 'empty', '.js': 'jsx' }, assetNames: '[name]', resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.json'], mainFields: ['browser', 'module', 'main'],
  define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false', 'process.env.EXPO_PUBLIC_SERVER_HOST': '""', 'process.env.EXPO_OS': '"web"', global: 'globalThis' }, legalComments: 'none',
  plugins: [{ name: 'app', setup(b) {
    b.onResolve({ filter: /^react-native$/ }, () => ({ path: path.join(here, 'rn.js') }));
    b.onResolve({ filter: /^@deepcut\/shared$/ }, () => ({ path: path.join(root, 'packages/shared/src/index.ts') }));
    b.onResolve({ filter: new RegExp(`^(${Object.keys(stub).map((k) => k.replace(/[/]/g, '\\/')).join('|')})$`) }, (a) => ({ path: path.join(here, 'stubs.tsx'), suffix: `?${stub[a.path]}` }));
  } }],
});
for (const f of fs.readdirSync(path.join(mobile, 'assets/fonts'))) fs.copyFileSync(path.join(mobile, 'assets/fonts', f), path.join(here, 'dist', f));
fs.copyFileSync(path.join(here, 'app.html'), path.join(here, 'dist/app.html')); fs.copyFileSync(path.join(here, 'index.html'), path.join(here, 'dist/index.html'));

fs.copyFileSync(path.join(here, '../characters/round3.html'), path.join(here, 'dist/characters.html'));

fs.copyFileSync(path.join(here, 'background.html'), path.join(here, 'dist/background.html')); for (const f of fs.readdirSync(path.join(here, '../clips'))) fs.copyFileSync(path.join(here, '../clips', f), path.join(here, 'dist', f));

import { build } from 'esbuild';
const common = { bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external', alias: { '@assignart/shared': '../shared/src/index.ts' }, sourcemap: true };
await build({ ...common, entryPoints: { index: 'src/index.ts', createAdmin: 'src/scripts/createAdmin.ts' }, outdir: 'dist' });
console.log('server built');

#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeBuildMarkers } from './write-build-markers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const entry = join(root, 'src', 'index.ts');

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: 'inherit', cwd: root });
}

// 1. Start from a clean dist/ (CommonJS) and esm/ (ES modules).
for (const dir of ['dist', 'esm']) {
  rmSync(join(root, dir), { recursive: true, force: true });
  mkdirSync(join(root, dir), { recursive: true });
}

// 2. Bundle the runtime with bun — one CommonJS build, one ESM build.
const bunBuild = (format, outdir) => [
  'build',
  entry,
  '--outdir',
  outdir,
  '--target',
  'node',
  '--format',
  format,
  '--sourcemap=external',
];
run('bun', bunBuild('cjs', 'dist'));
run('bun', bunBuild('esm', 'esm'));

// 3. Emit the public type declarations with tsc (bun does not emit .d.ts).
const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
run(process.execPath, [tsc, '-p', 'tsconfig.build.json', '--outDir', 'dist']);
run(process.execPath, [tsc, '-p', 'tsconfig.build.json', '--outDir', 'esm']);

// 4. Mark each directory's module system so Node resolves it unambiguously.
writeBuildMarkers(root);

process.stdout.write('build complete: dist (cjs) + esm (esm) + .d.ts\n');

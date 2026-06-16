#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const tgzArg = process.argv[2];
if (!tgzArg) {
  console.error('usage: verify-packaged.mjs <path-to-.tgz>');
  process.exit(2);
}
const tgz = resolve(process.cwd(), tgzArg);

const node = process.execPath;

const results = [];
let aborted = false;
function step(name, fn, { critical = false } = {}) {
  if (aborted) {
    process.stdout.write(`\n=== ${name} (skipped) ===\n`);
    results.push([name, 'skip']);
    return false;
  }
  process.stdout.write(`\n=== ${name} ===\n`);
  try {
    fn();
    results.push([name, true]);
    return true;
  } catch (err) {
    console.error(String(err?.message ? err.message : err));
    results.push([name, false]);
    // A critical step is a prerequisite for everything after it (e.g. the install):
    // mark the run aborted so the rest is skipped instead of cascading into noise.
    if (critical) aborted = true;
    return false;
  }
}
function run(cmd, args, opts = {}) {
  execFileSync(cmd, args, { stdio: 'inherit', ...opts });
}
// npm is `npm.cmd` on Windows, and Node refuses to execFile `.cmd`/`.bat` files directly
// (CVE-2024-27980). Spawn cmd.exe with an argument ARRAY (no shell string is constructed,
// so there is no injection surface); on POSIX run npm directly.
function npmInstall(args, cwd) {
  if (process.platform === 'win32') {
    run(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm', ...args], { cwd });
  } else {
    run('npm', args, { cwd });
  }
}

const tmp = mkdtempSync(join(tmpdir(), 'gh-graphql-verify-'));
try {
  writeFileSync(
    join(tmp, 'package.json'),
    `${JSON.stringify({ name: 'github-graphql-api-consumer', private: true, version: '0.0.0' }, null, 2)}\n`,
  );

  // typescript@latest is intentional: verify the published types resolve against the CURRENT
  // TypeScript. This is what surfaces resolution regressions in newer compilers.
  step(
    'install packed tarball + typescript',
    () => {
      npmInstall(['install', tgz, 'typescript@latest', '--no-audit', '--no-fund', '--silent'], tmp);
    },
    { critical: true },
  );

  // 1) Runtime smoke — every import style resolves and constructs a client.
  step('copy smoke consumers into consumer project', () => {
    copyFileSync(join(here, 'smoke', 'consumer.cjs'), join(tmp, 'consumer.cjs'));
    copyFileSync(join(here, 'smoke', 'consumer.mjs'), join(tmp, 'consumer.mjs'));
  });
  step('runtime: CommonJS require()', () => run(node, ['--test', 'consumer.cjs'], { cwd: tmp }));
  step('runtime: ESM import', () => run(node, ['--test', 'consumer.mjs'], { cwd: tmp }));

  // 2) Type resolution — CJS + ESM consumers across resolution modes. `dom` is in the lib
  // set because the public surface exposes a `URL` (every realistic consumer has either the
  // DOM lib or @types/node, both of which provide it).
  const tscBin = join(tmp, 'node_modules', 'typescript', 'bin', 'tsc');
  const useNamed =
    "import { GitHub } from 'github-graphql-api';\nexport const client: GitHub = new GitHub({ token: 'x' });\n";
  const useDefault =
    "import GitHub from 'github-graphql-api';\nexport const client: GitHub = new GitHub({ token: 'x' });\n";

  function typeCase(dir, pkgType, modes) {
    const d = join(tmp, dir);
    mkdirSync(d, { recursive: true });
    if (pkgType) writeFileSync(join(d, 'package.json'), `${JSON.stringify({ type: pkgType })}\n`);
    writeFileSync(join(d, 'use_named.ts'), useNamed);
    writeFileSync(join(d, 'use_default.ts'), useDefault);
    for (const m of modes) {
      step(`types: ${dir} (module=${m.module}, moduleResolution=${m.moduleResolution})`, () => {
        const extraFlags = m.ignoreDeprecations
          ? ['--ignoreDeprecations', m.ignoreDeprecations]
          : [];
        run(
          node,
          [
            tscBin,
            '--noEmit',
            '--strict',
            '--skipLibCheck',
            '--target',
            'es2020',
            '--lib',
            'es2020,dom',
            '--module',
            m.module,
            '--moduleResolution',
            m.moduleResolution,
            ...extraFlags,
            join(d, 'use_named.ts'),
            join(d, 'use_default.ts'),
          ],
          { cwd: tmp },
        );
      });
    }
  }

  typeCase('types-cjs', 'commonjs', [
    // classic node10 resolution validates the legacy top-level `types`/`main` path (it ignores
    // `exports`). TS6 made node10 a hard error, so suppress that one deprecation.
    { module: 'commonjs', moduleResolution: 'node', ignoreDeprecations: '6.0' },
    { module: 'node16', moduleResolution: 'node16' },
  ]);
  typeCase('types-esm', 'module', [
    { module: 'nodenext', moduleResolution: 'nodenext' },
    { module: 'esnext', moduleResolution: 'bundler' },
  ]);
} finally {
  try {
    rmSync(tmp, { recursive: true, force: true });
  } catch {
    /* best effort */
  }
}

process.stdout.write('\n=== verify-packaged summary ===\n');
for (const [name, status] of results) {
  const label = status === true ? 'PASS' : status === 'skip' ? 'SKIP' : 'FAIL';
  process.stdout.write(`${label}  ${name}\n`);
}
const failed = results.filter(([, status]) => status === false);
if (failed.length) {
  process.stderr.write(`\n${failed.length} packaged check(s) failed\n`);
  process.exit(1);
}
process.stdout.write('\nAll packaged checks passed.\n');

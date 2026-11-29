import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO_ROOT, rmrf, runScript, tmpDir, writeTree } from './helpers.mjs';

// The tree as it looks once the contract task has landed: one package.json with every
// script, one install, the four areas.
const SCRIPTS = {
  typecheck: 'tsc --noEmit',
  test: 'vitest run',
  build: 'ng build',
  check: 'npm run typecheck && npm test && npm run build',
  e2e: 'playwright test',
  'test:live': 'vitest run --config tests/live/vitest.config.ts',
};
const packageJson = (scripts = SCRIPTS) => JSON.stringify({ name: 'learning-assistant', scripts });

const FULL = {
  'package.json': packageJson(),
  'node_modules/.keep': '',
  'tsconfig.json': '{}',
  'shared/api.ts': '',
  'server/app.ts': '',
  'server/index.ts': '',
  'server/engine/engine.ts': '',
  'server/subjects/math/guidelines.md': '',
  'client/src/app/app.ts': '',
  'client/src/app/app.html': '',
  'tests/server/validator.test.ts': '',
  'tests/live/scenarios.test.ts': '',
  'tests/e2e/math.spec.ts': '',
  'docs/scenarios.md': '',
};

const cleanup = [];
after(() => cleanup.forEach(rmrf));

function tree(files = FULL) {
  const root = writeTree(tmpDir('la-map-'), files);
  cleanup.push(root);
  return root;
}

function mapIn(root, ...args) {
  return mapWithEnv(root, {}, ...args);
}

function mapWithEnv(root, env, ...args) {
  // The live row looks for the key in the environment and in .env; a key exported in the
  // shell that runs the tests must not leak into them.
  const r = runScript('lib/pkgmap.sh', undefined, {
    env: { CLAUDE_PROJECT_DIR: root, OPENAI_API_KEY: '', ...env },
    args,
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [label, cwd, command] = line.split('\t');
      return { label, cwd, command };
    });
}

const labels = (rows) => rows.map((r) => r.label);
const row = (rows, label) => rows.find((r) => r.label === label);
const skips = (rows) => rows.filter((r) => r.label === 'skip').map((r) => r.command);
const full = tree();

describe('pkgmap maps touched paths to the Verify commands', () => {
  test('server source -> npm run typecheck, npm test, then the print guard on that file', () => {
    const rows = mapIn(full, 'server/engine/engine.ts');
    assert.deepEqual(rows.slice(0, 2), [
      { label: 'typecheck', cwd: '.', command: 'npm run typecheck' },
      { label: 'test', cwd: '.', command: 'npm test' },
    ]);
    assert.deepEqual(labels(rows), ['typecheck', 'test', 'print-guard']);
    assert.match(row(rows, 'print-guard').command, /print-guard\.sh server\/engine\/engine\.ts$/);
  });

  test('shared/ and tests/server/ are the server side: typecheck and test, no print guard', () => {
    assert.deepEqual(labels(mapIn(full, 'shared/api.ts')), ['typecheck', 'test']);
    assert.deepEqual(labels(mapIn(full, 'tests/server/validator.test.ts')), ['typecheck', 'test']);
  });

  test('a server file that is not TypeScript (the guidelines) still runs the server checks', () => {
    assert.deepEqual(labels(mapIn(full, 'server/subjects/math/guidelines.md')), ['typecheck', 'test']);
  });

  test('client source -> npm run build, then the print guard; a template gets the build alone', () => {
    const rows = mapIn(full, 'client/src/app/app.ts');
    assert.deepEqual(labels(rows), ['build', 'print-guard']);
    assert.deepEqual(rows[0], { label: 'build', cwd: '.', command: 'npm run build' });
    assert.deepEqual(labels(mapIn(full, 'client/src/app/app.html')), ['build']);
  });

  test('e2e and live test files -> the type check only; their suites never run on their own', () => {
    assert.deepEqual(labels(mapIn(full, 'tests/e2e/math.spec.ts')), ['typecheck']);
    assert.deepEqual(labels(mapIn(full, 'tests/live/scenarios.test.ts')), ['typecheck']);
  });

  test('the server side and the client touched together -> npm run check, once', () => {
    const rows = mapIn(full, 'server/app.ts', 'client/src/app/app.ts');
    assert.deepEqual(labels(rows), ['check', 'print-guard']);
    assert.equal(row(rows, 'check').command, 'npm run check');
    assert.match(row(rows, 'print-guard').command, /print-guard\.sh server\/app\.ts client\/src\/app\/app\.ts$/);
  });

  test('a root file (package.json, a tsconfig, a config) -> everything', () => {
    for (const p of ['package.json', 'tsconfig.json', 'playwright.config.ts', 'vitest.config.ts']) {
      assert.deepEqual(labels(mapIn(full, p)), ['check', 'print-guard', 'hooks'], p);
    }
  });

  test('--all -> npm run check, the print guard over both sides, and the harness last', () => {
    const rows = mapIn(full, '--all');
    assert.deepEqual(labels(rows), ['check', 'print-guard', 'hooks']);
    assert.match(row(rows, 'print-guard').command, /print-guard\.sh --all$/);
  });

  test('--e2e and --live add their suites after the default checks, only when asked', () => {
    const withKey = tree({ ...FULL, '.env': 'OPENAI_API_KEY=sk-test-value\n' });
    assert.deepEqual(labels(mapIn(withKey, '--all', '--e2e', '--live')), ['check', 'e2e', 'live', 'print-guard', 'hooks']);
    const rows = mapIn(withKey, '--e2e', '--live', 'client/src/app/app.html');
    assert.deepEqual(rows.map((r) => r.command), ['npm run build', 'npm run e2e', 'npm run test:live']);
    assert.ok(!labels(mapIn(withKey, '--all')).some((l) => l === 'e2e' || l === 'live'));
  });

  test('absolute path inside the project is accepted', () => {
    assert.deepEqual(labels(mapIn(full, `${full}/server/app.ts`)), ['typecheck', 'test', 'print-guard']);
  });

  test('hook edits -> hook self-test', () => {
    const rows = mapIn(REPO_ROOT, '.claude/hooks/git-guard.sh');
    assert.deepEqual(labels(rows), ['hooks']);
    assert.match(rows[0].command, /node --test .*hooks\/tests\/\*\.test\.mjs/);
  });

  test('paths outside the project, docs, plans and build output produce nothing', () => {
    assert.deepEqual(mapIn(full, '/outside/file.ts'), []);
    assert.deepEqual(mapIn(full, 'docs/scenarios.md'), []);
    assert.deepEqual(mapIn(full, 'ARCHITECTURE.md'), []);
    assert.deepEqual(mapIn(full, 'dev/active/server/plan.md'), []);
    assert.deepEqual(mapIn(full, '.claude/rules/server.md'), []);
    assert.deepEqual(mapIn(full, 'client/node_modules/x/index.ts'), []);
    assert.deepEqual(mapIn(full, 'client/dist/browser/main.js'), []);
    assert.deepEqual(mapIn(full), []);
  });
});

// The harness lands before package.json does. A check that cannot run yet says so in one
// line and never fails the Stop hook.
describe('pkgmap on a tree that is not built yet', () => {
  test('no package.json: every wanted check is one skip line with the reason', () => {
    const bare = tree({ 'server/app.ts': '', 'client/src/app/app.ts': '' });
    const server = mapIn(bare, 'server/app.ts');
    assert.deepEqual(skips(server), [
      'npm run typecheck: package.json does not exist yet',
      'npm test: package.json does not exist yet',
    ]);
    assert.deepEqual(labels(server), ['skip', 'skip', 'print-guard']);
    assert.deepEqual(skips(mapIn(bare, 'client/src/app/app.ts')), ['npm run build: package.json does not exist yet']);
    assert.deepEqual(skips(mapIn(bare, '--all', '--e2e')), [
      'npm run check: package.json does not exist yet',
      'npm run e2e: package.json does not exist yet',
    ]);
  });

  test('a package.json without the script: the skip line names the script', () => {
    const partial = tree({ 'package.json': packageJson({ typecheck: 'tsc --noEmit' }), 'node_modules/.keep': '', 'server/app.ts': '' });
    const rows = mapIn(partial, 'server/app.ts');
    assert.deepEqual(labels(rows), ['typecheck', 'skip', 'print-guard']);
    assert.deepEqual(skips(rows), ['npm test: package.json has no "test" script yet']);
  });

  test('scripts but no node_modules: the skip line says to install', () => {
    const noInstall = tree({ 'package.json': packageJson(), 'client/src/app/app.ts': '' });
    assert.match(skips(mapIn(noInstall, 'client/src/app/app.ts'))[0], /^npm run build: node_modules is missing, run npm install first$/);
  });

  test('this repository today: --all never fails, and the harness row is last', () => {
    const rows = mapIn(REPO_ROOT, '--all');
    assert.equal(rows.at(-1).label, 'hooks');
    assert.ok(rows.some((r) => r.label === 'check' || (r.label === 'skip' && /^npm run check: /.test(r.command))), JSON.stringify(rows));
  });
});

// The live tests call the real model: they need the key and cost money. Without the key
// the row is a skip line, and the key itself never appears in the output.
describe('pkgmap gates the live tests on the key', () => {
  test('--live without a key in .env or in the environment is a skip line that says to tell Kfir', () => {
    const rows = mapIn(full, '--live', 'server/app.ts');
    assert.deepEqual(labels(rows), ['typecheck', 'test', 'skip', 'print-guard']);
    assert.match(skips(rows)[0], /^npm run test:live: no OPENAI_API_KEY in \.env; .*tell Kfir$/);
  });

  test('an empty or commented-out key in .env counts as missing', () => {
    for (const env of ['OPENAI_API_KEY=\n', '# OPENAI_API_KEY=sk-commented\n', 'OPENAI_MODEL=some-model\n']) {
      const t = tree({ ...FULL, '.env': env });
      assert.deepEqual(labels(mapIn(t, '--live')), ['skip'], env);
    }
  });

  test('with the key in .env the row runs, and no row prints the key', () => {
    const t = tree({ ...FULL, '.env': 'PORT=3000\nOPENAI_API_KEY=sk-secret-value-123\n' });
    const rows = mapIn(t, '--live');
    assert.deepEqual(rows, [{ label: 'live', cwd: '.', command: 'npm run test:live' }]);
    assert.doesNotMatch(JSON.stringify(mapIn(t, '--all', '--live')), /sk-secret-value-123/);
  });

  test('a key exported in the environment is enough', () => {
    assert.deepEqual(labels(mapWithEnv(full, { OPENAI_API_KEY: 'sk-from-env' }, '--live')), ['live']);
  });
});

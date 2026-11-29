import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { INFRA_DIR, git, initGitRepo, rmrf, runScript, tmpDir, writeTree } from './helpers.mjs';

// console.log in product source: server/ (except server/index.ts, the one file that may
// log) and client/src/. The error handler uses console.error. Tests may print.

function repo(files = {}) {
  const dir = tmpDir('la-pg-');
  initGitRepo(dir);
  writeTree(dir, files);
  after(() => rmrf(dir));
  return dir;
}

const guardIn = (dir, ...args) => runScript('print-guard.sh', undefined, { env: { CLAUDE_PROJECT_DIR: dir }, args });

const files = repo({
  'server/index.ts': 'const app = buildApp(llm);\napp.listen(port, () => console.log(`listening on ${port}`));\n',
  'server/app.ts': 'export function buildApp() {\n  console.log("building");\n  console.error("the error handler may");\n}\n',
  'server/engine/engine.ts': '  console.log(session);\n  // console.log("old");\n  console.error(error);\n',
  'server/engine/tutor-rules.md': 'console.log( in prose\n',
  'client/src/app/app.ts': 'export class App {\n  init() {\n    console.log(this.feed());\n    console.warn("w");\n    console.error("e");\n  }\n}\n',
  'client/src/app/app.spec.ts': 'console.log("spec");\n',
  'client/src/app/api.service.ts': '/**\n * console.log( is banned here.\n */\nexport const level = 1;\n',
  'client/proxy.conf.ts': 'console.log("outside client/src");\n',
  'client/node_modules/x/index.ts': 'console.log("a dependency");\n',
  'shared/api.ts': 'console.log("types only, and not scanned");\n',
  'tests/server/engine.test.ts': 'console.log("tests may print");\n',
  'tests/e2e/server.ts': 'console.log("the e2e server may print");\n',
  'docs/scenarios.md': 'console.log( in prose\n',
  '.claude/hooks/x.mjs': 'console.log("harness code is not product source");\n',
});

describe('print-guard flags console.log in product source', () => {
  test('console.log in server source, as path:line: code; console.error passes', () => {
    const r = guardIn(files, 'server/app.ts', 'server/engine/engine.ts');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /^server\/app\.ts:2: console\.log\("building"\);$/m);
    assert.doesNotMatch(r.stdout, /app\.ts:3:/);
    assert.match(r.stdout, /^server\/engine\/engine\.ts:1: console\.log\(session\);$/m);
    assert.doesNotMatch(r.stdout, /engine\.ts:2:/, 'a commented-out call is a review finding, not a guard hit');
    assert.doesNotMatch(r.stdout, /engine\.ts:3:/);
    assert.match(r.stdout, /only server\/index\.ts may log/);
    assert.match(r.stdout, /2 console\.log call/);
  });

  test('server/index.ts is the one file that may log', () => {
    const r = guardIn(files, 'server/index.ts');
    assert.equal(r.status, 0, r.stdout);
    assert.equal(r.stdout, '');
  });

  test('console.log in client/src; console.warn and console.error pass', () => {
    const r = guardIn(files, 'client/src/app/app.ts');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /^client\/src\/app\/app\.ts:3: console\.log\(this\.feed\(\)\);$/m);
    assert.doesNotMatch(r.stdout, /app\.ts:[45]:/);
    assert.match(r.stdout, /every student's browser/);
  });

  test('specs, comments and dependency output are exempt: exit 0, silent', () => {
    const r = guardIn(files, 'client/src/app/app.spec.ts', 'client/src/app/api.service.ts', 'client/node_modules/x/index.ts');
    assert.equal(r.status, 0, r.stdout);
    assert.equal(r.stdout, '');
  });

  test('tests/, shared/, client files outside src/, other folders and missing files are not scanned', () => {
    const r = guardIn(files, 'tests/server/engine.test.ts', 'tests/e2e/server.ts', 'shared/api.ts', 'client/proxy.conf.ts',
      'server/engine/tutor-rules.md', 'docs/scenarios.md', '.claude/hooks/x.mjs', 'server/gone.ts', '/outside/app.ts');
    assert.equal(r.status, 0, r.stdout);
  });

  test('absolute paths inside the project resolve against its root', () => {
    const r = guardIn(files, path.join(files, 'client/src/app/app.ts'));
    assert.equal(r.status, 1);
    assert.match(r.stdout, /^client\/src\/app\/app\.ts:3:/m);
  });

  test('--all scans every tracked and untracked file under server/ and client/src/', () => {
    const r = guardIn(files, '--all');
    assert.equal(r.status, 1);
    const hitFiles = r.stdout.split('\n').filter((l) => /^\S+:\d+: /.test(l)).map((l) => l.split(':')[0]);
    assert.deepEqual([...new Set(hitFiles)].sort(), ['client/src/app/app.ts', 'server/app.ts', 'server/engine/engine.ts']);
  });
});

describe('print-guard --staged judges what will be committed', () => {
  const dir = repo();
  const f = 'client/src/app/staged.ts';
  test('a staged console.log fails even after the working copy drops it', () => {
    writeTree(dir, { [f]: 'console.log("staged");\n' });
    git(dir, 'add', f);
    writeTree(dir, { [f]: 'export {};\n' });
    const r = guardIn(dir, '--staged');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /^client\/src\/app\/staged\.ts:1: console\.log\("staged"\);$/m);
  });
  test('a clean staged blob passes even when the working copy prints', () => {
    git(dir, 'add', f);
    writeTree(dir, { [f]: 'console.log("not staged");\n' });
    assert.equal(guardIn(dir, '--staged').status, 0);
  });
});

describe('the git pre-commit runs the guard on the staged files (core.hooksPath .claude/hooks/git)', () => {
  const dir = repo();
  const commit = () => git(dir, '-c', `core.hooksPath=${path.join(INFRA_DIR, 'hooks', 'git')}`, 'commit', '-q', '-m', 'feat: x');
  test('refuses a commit with a staged console.log, then takes it once the line is gone', () => {
    writeTree(dir, { 'server/engine/x.ts': 'console.log("x");\n' });
    git(dir, 'add', 'server/engine/x.ts');
    let r = commit();
    assert.notEqual(r.status, 0, 'the commit went through');
    assert.match(`${r.stdout}\n${r.stderr}`, /server\/engine\/x\.ts:1: console\.log\("x"\);/);
    writeTree(dir, { 'server/engine/x.ts': 'export const x = 1;\n' });
    git(dir, 'add', 'server/engine/x.ts');
    r = commit();
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  });
});

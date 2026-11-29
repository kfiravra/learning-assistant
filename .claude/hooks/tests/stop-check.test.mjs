import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STATE_ROOT, initGitRepo, parseJson, rmrf, runHook, tmpDir } from './helpers.mjs';

// A fake package map: one check whose command comes from $FAKE_CMD.
const scratch = tmpDir();
const fakeMap = path.join(scratch, 'pkgmap.sh');
fs.writeFileSync(fakeMap, '#!/usr/bin/env bash\nprintf \'fake\\t.\\t%s\\n\' "$FAKE_CMD"\n');
// The touched file must exist: stop-check drops deleted files (see below).
fs.mkdirSync(path.join(scratch, 'client', 'src', 'app'), { recursive: true });
fs.writeFileSync(path.join(scratch, 'client', 'src', 'app', 'x.ts'), 'export const x = 1;\n');

let counter = 0;
function session(touched = 'client/src/app/x.ts') {
  const sid = `test-${process.pid}-${++counter}`;
  const dir = path.join(STATE_ROOT, sid);
  fs.mkdirSync(dir, { recursive: true });
  if (touched !== null) fs.writeFileSync(path.join(dir, 'touched'), `${touched}\n`);
  return { sid, dir };
}

function stop(sid, cmd, extra = {}, input = {}, root = scratch) {
  return runHook('stop-check.sh', { session_id: sid, stop_hook_active: false, ...input }, {
    env: { CLAUDE_PROJECT_DIR: root, LA_STOP_PKGMAP: fakeMap, FAKE_CMD: cmd, ...extra },
  });
}

// The block reason for a failing fake check whose output is these lines.
function reasonFor(lines, exit = 1) {
  const cmd = [...lines.map((l) => `echo "${l}"`), `exit ${exit}`].join('; ');
  const r = parseJson(stop(session().sid, cmd).stdout);
  assert.equal(r?.decision, 'block', JSON.stringify(r));
  return r.reason;
}

after(() => rmrf(scratch));

describe('stop-check', () => {
  test('nothing touched -> silent exit 0', () => {
    const s = session(null);
    const r = stop(s.sid, 'true');
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  });

  test('green check -> silent, touched list cleared', () => {
    const s = session();
    const r = stop(s.sid, 'true');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '');
    assert.equal(fs.readFileSync(path.join(s.dir, 'touched'), 'utf8'), '');
  });

  test('failing check -> blocks once with the error lines, then only reports the same errors', () => {
    const s = session();
    const cmd = 'echo "src/x.ts(3,5): error TS2322: boom"; exit 1';
    const first = parseJson(stop(s.sid, cmd).stdout);
    assert.ok(first, 'expected JSON');
    assert.equal(first.decision, 'block');
    assert.match(first.reason, /fake \(exit 1\)/);
    assert.match(first.reason, /error TS2322/);
    assert.equal(fs.readFileSync(path.join(s.dir, 'touched'), 'utf8').trim(), 'client/src/app/x.ts');

    const second = parseJson(stop(s.sid, cmd).stdout);
    assert.ok(second, 'expected JSON');
    assert.equal(second.decision, undefined);
    assert.match(second.systemMessage, /errors remain/);
  });

  test('different errors after a block -> blocks again', () => {
    const s = session();
    assert.equal(parseJson(stop(s.sid, 'echo "a.ts(1,1): error TS1"; exit 1').stdout).decision, 'block');
    assert.equal(parseJson(stop(s.sid, 'echo "b.ts(1,1): error TS2"; exit 1').stdout).decision, 'block');
  });

  test('stop_hook_active -> reports instead of blocking', () => {
    const s = session();
    const r = parseJson(stop(s.sid, 'echo "server/app.ts(1,1): error TS2304: boom"; exit 1', {}, { stop_hook_active: true }).stdout);
    assert.equal(r.decision, undefined);
    assert.match(r.systemMessage, /TS2304/);
  });

  test('red marker (deliberate failing test) -> reports instead of blocking', () => {
    const s = session();
    fs.writeFileSync(path.join(s.dir, 'red'), '');
    const r = parseJson(stop(s.sid, 'exit 1').stdout);
    assert.equal(r.decision, undefined);
    assert.match(r.systemMessage, /errors remain/);
  });

  test('output without recognisable error lines falls back to the tail', () => {
    const s = session();
    const r = parseJson(stop(s.sid, 'echo "something went wrong here"; exit 3').stdout);
    assert.equal(r.decision, 'block');
    assert.match(r.reason, /something went wrong here/);
  });

  test('deadline reached -> check skipped and named, nothing blocked', () => {
    const s = session();
    const r = parseJson(stop(s.sid, 'exit 1', { LA_STOP_DEADLINE: '1' }).stdout);
    assert.equal(r.decision, undefined);
    assert.match(r.systemMessage, /skipped: fake \(deadline\)/);
  });

  test('dry run prints the command and exits 0', () => {
    const s = session();
    const r = stop(s.sid, 'true', { LA_STOP_DRY_RUN: '1' });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, 'fake: (cd . && true)');
  });
});

// The Stop hook runs the type check, the unit tests and the client build. Each prints
// file:line in its own shape, and the block reason must keep it. The tsc and Vitest samples
// were captured from a real run on 2026-11-29; the Angular rows came with the harness.
describe('stop-check keeps file:line for the tsc, Vitest, Angular build and print-guard formats', () => {
  test('tsc: file(line,col): error TS… rows pass through, each once', () => {
    const ts = "tests/server/bad.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'.";
    const reason = reasonFor([ts, ts], 2);
    assert.deepEqual(reason.split('\n').filter((l) => l.includes('TS2322')), [ts]);
  });
  test('tsc --pretty and the Angular compiler: file:line:col - error … lines pass through', () => {
    const reason = reasonFor(['src/app/app.html:3:5 - error NG8002: Cannot bind to foo since it is not a known property of div.', '', 'Found 1 error.']);
    assert.match(reason, /^src\/app\/app\.html:3:5 - error NG8002: Cannot bind to foo/m);
    assert.match(reason, /^Found 1 error\.$/m);
  });
  test('Vitest: the FAIL line, the assertion and the location survive, not the code excerpt', () => {
    const reason = reasonFor([
      ' RUN  v5.1.2 /repo',
      ' FAIL  tests/server/validator.test.ts > validator > a number alone is correct when it is the solution',
      'AssertionError: expected 5 to be 6 // Object.is equality',
      '- Expected',
      '+ Received',
      ' ❯ tests/server/validator.test.ts:5:19',
      '      5|     expect(2 + 3).toBe(6);',
      ' Test Files  1 failed (1)',
      '      Tests  1 failed | 1 passed (2)',
    ]);
    assert.match(reason, /^FAIL {2}tests\/server\/validator\.test\.ts > validator > a number alone is correct/m);
    assert.match(reason, /^AssertionError: expected 5 to be 6/m);
    assert.match(reason, /^❯ tests\/server\/validator\.test\.ts:5:19$/m);
    assert.match(reason, /^Tests {2}1 failed \| 1 passed \(2\)$/m);
    assert.doesNotMatch(reason, /5\|/);
    assert.doesNotMatch(reason, /Expected|Received|RUN/);
  });
  test('ng build: the [ERROR] line and its later location line, not the code excerpt', () => {
    const reason = reasonFor([
      '✘ [ERROR] NG8002: Cannot bind to foo since it is not a known property of div. [plugin angular-compiler]',
      '',
      '    src/app/app.html:3:5:',
      '      3 │ <div [foo]=x></div>',
    ]);
    assert.match(reason, /\[ERROR\] NG8002: Cannot bind to foo/);
    assert.match(reason, /^src\/app\/app\.html:3:5$/m);
    assert.doesNotMatch(reason, /3 │/);
  });
  test('print-guard: path:line: code rows pass through', () => {
    const reason = reasonFor(['client/src/app/x.ts:12: console.log(this.feed());', "  client: console.log ships to every student's browser."]);
    assert.match(reason, /^client\/src\/app\/x\.ts:12: console\.log\(this\.feed\(\)\);$/m);
  });
});

describe('stop-check housekeeping (2026-11-01)', () => {
  test('a touched file that was deleted since is dropped, so nothing runs for it', () => {
    const s = session('client/src/app/gone.ts');
    const r = stop(s.sid, 'exit 1');
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.equal(fs.readFileSync(path.join(s.dir, 'touched'), 'utf8'), '');
  });
  test('the same errors twice clear the touched list so a red session is not re-checked every Stop', () => {
    const s = session();
    const cmd = 'echo "a.ts(1,1): error TS1"; exit 1';
    assert.equal(parseJson(stop(s.sid, cmd).stdout).decision, 'block');
    assert.equal(fs.readFileSync(path.join(s.dir, 'touched'), 'utf8').trim(), 'client/src/app/x.ts');
    assert.match(parseJson(stop(s.sid, cmd).stdout).systemMessage, /errors remain/);
    assert.equal(fs.readFileSync(path.join(s.dir, 'touched'), 'utf8'), '');
    const third = stop(s.sid, cmd);
    assert.equal(third.stdout, '');
  });
});

// 2026-11-29: the server task and the client task run as two sessions in one folder, so the
// dirty tree holds the files of both. The hook used to fall back to that tree when a session
// had recorded nothing (2026-11-01), which made one session run the other task's checks and
// block on its errors. Only the recorded list counts now.
describe('stop-check checks only what the session touched (2026-11-29 two sessions, one folder)', () => {
  const repo = tmpDir();
  initGitRepo(repo);
  // Uncommitted work of both tasks, as the tree looks while they run at the same time.
  for (const f of ['server/app.ts', 'client/src/app/x.ts']) {
    fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true });
    fs.writeFileSync(path.join(repo, f), 'export const x = 1;\n');
  }
  // A map that records the paths it was asked about, then emits one check from $FAKE_CMD.
  const asked = path.join(scratch, 'asked.txt');
  const recordingMap = path.join(scratch, 'recording-map.sh');
  fs.writeFileSync(recordingMap, `#!/usr/bin/env bash\nprintf '%s\\n' "$@" > "${asked}"\nprintf 'fake\\t.\\t%s\\n' "$FAKE_CMD"\n`);
  const stopIn = (sid, cmd) => stop(sid, cmd, { LA_STOP_PKGMAP: recordingMap }, {}, repo);
  const askedPaths = () => (fs.existsSync(asked) ? fs.readFileSync(asked, 'utf8').trim().split('\n') : null);
  after(() => rmrf(repo));

  test('a session that recorded nothing runs no check, however dirty the tree is', () => {
    fs.rmSync(asked, { force: true });
    const s = session(null);
    const r = stopIn(s.sid, 'echo "client/src/app/x.ts(1,1): error TS1"; exit 1');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '', 'the red check of the other task reached this session');
    assert.equal(askedPaths(), null, 'the map was asked about the dirty tree');
  });

  test('only the recorded files reach the map, never the dirty files of the other session', () => {
    fs.rmSync(asked, { force: true });
    const s = session('server/app.ts');
    assert.equal(stopIn(s.sid, 'true').stdout, '');
    assert.deepEqual(askedPaths(), ['server/app.ts']);
  });

  test('once the list is cleared the next stop is silent, even after the tree changes', () => {
    const s = session('server/app.ts');
    assert.equal(stopIn(s.sid, 'true').stdout, '');
    fs.writeFileSync(path.join(repo, 'client', 'src', 'app', 'x.ts'), 'export const x = 12345;\n');
    fs.rmSync(asked, { force: true });
    assert.equal(stopIn(s.sid, 'exit 1').stdout, '');
    assert.equal(askedPaths(), null);
  });

  test('no state about the tree is kept', () => {
    const s = session(null);
    stopIn(s.sid, 'true');
    assert.equal(fs.existsSync(path.join(s.dir, 'last-tree')), false);
  });
});

describe('stop-check without jq reports and exits 0 (2026-11-01 fail-open)', () => {
  test('prints the install hint instead of pretending to check', async () => {
    const { pathWithoutJq } = await import('./helpers.mjs');
    const bin = pathWithoutJq();
    try {
      const s = session();
      const r = stop(s.sid, 'exit 1', { PATH: bin });
      assert.equal(r.status, 0);
      assert.match(r.stdout, /jq is not installed/);
    } finally {
      rmrf(bin);
    }
  });
});

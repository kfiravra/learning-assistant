import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STATE_ROOT, rmrf, runHook, tmpDir, writeTree } from './helpers.mjs';

const FILES = ['client/src/app/a.ts', 'client/src/app/b.ts', 'server/engine/c.ts', 'shared/api.ts', 'docs/notes.md'];
const project = tmpDir();
for (const f of FILES) {
  fs.mkdirSync(path.dirname(path.join(project, f)), { recursive: true });
  fs.writeFileSync(path.join(project, f), '');
}
after(() => rmrf(project));

let counter = 0;
function touchedAfter(input, root = project) {
  const sid = `pe-${process.pid}-${++counter}`;
  const r = runHook('post-edit.sh', { session_id: sid, ...input }, { env: { CLAUDE_PROJECT_DIR: root } });
  assert.equal(r.status, 0, r.stderr);
  const f = path.join(STATE_ROOT, sid, 'touched');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).sort() : [];
}

describe('post-edit records Edit/Write targets', () => {
  test('a file inside the project is recorded relative to the root', () => {
    assert.deepEqual(touchedAfter({ tool_name: 'Edit', tool_input: { file_path: `${project}/client/src/app/a.ts` } }), ['client/src/app/a.ts']);
  });
  test('a server edit and a contract edit are recorded too', () => {
    assert.deepEqual(touchedAfter({ tool_name: 'Write', tool_input: { file_path: `${project}/server/engine/c.ts` } }), ['server/engine/c.ts']);
    assert.deepEqual(touchedAfter({ tool_name: 'Write', tool_input: { file_path: `${project}/shared/api.ts` } }), ['shared/api.ts']);
  });
  test('a file outside the project (auto-memory, scratchpad) is ignored', () => {
    assert.deepEqual(touchedAfter({ tool_name: 'Write', tool_input: { file_path: '/elsewhere/memory.md' } }), []);
  });
});

// 2026-11-01: in bypass mode the harness edits through sed and heredocs; the Edit|Write
// matcher never fired and the Stop check saw nothing.
describe('post-edit records files written through Bash (2026-11-01 bypass-mode edits invisible)', () => {
  test('sed -i target', () => {
    assert.deepEqual(
      touchedAfter({ tool_name: 'Bash', cwd: project, tool_input: { command: "sed -i 's/a/b/' client/src/app/a.ts" } }),
      ['client/src/app/a.ts'],
    );
  });
  test('sed -i with several files and a cwd inside the project', () => {
    assert.deepEqual(
      touchedAfter({ tool_name: 'Bash', cwd: `${project}/client`, tool_input: { command: 'sed -i -e "s/x/y/" src/app/a.ts src/app/b.ts' } }),
      ['client/src/app/a.ts', 'client/src/app/b.ts'],
    );
  });
  test('redirect and append targets, including heredoc writes', () => {
    assert.deepEqual(
      touchedAfter({ tool_name: 'Bash', cwd: project, tool_input: { command: "cat > client/src/app/b.ts <<'EOF'\nexport {};\nEOF" } }),
      ['client/src/app/b.ts'],
    );
    assert.deepEqual(
      touchedAfter({ tool_name: 'Bash', cwd: project, tool_input: { command: 'echo "export const x = 1;" >> server/engine/c.ts' } }),
      ['server/engine/c.ts'],
    );
  });
  test('tee targets', () => {
    assert.deepEqual(
      touchedAfter({ tool_name: 'Bash', cwd: project, tool_input: { command: 'printf "a" | tee -a client/src/app/a.ts client/src/app/b.ts >/dev/null' } }),
      ['client/src/app/a.ts', 'client/src/app/b.ts'],
    );
  });
  test('absolute paths resolve to project-relative entries', () => {
    assert.deepEqual(
      touchedAfter({ tool_name: 'Bash', cwd: '/tmp', tool_input: { command: `sed -i 's/a/b/' ${project}/client/src/app/a.ts` } }),
      ['client/src/app/a.ts'],
    );
  });
  test('read-only commands, /dev/null, descriptors and non-existent targets record nothing', () => {
    for (const command of [
      'git status',
      'cat client/src/app/a.ts',
      'npm test 2>&1 | tail -5',
      'echo hi > /dev/null',
      'echo hi > client/src/app/does-not-exist.ts; rm client/src/app/does-not-exist.ts',
      'grep -r "sed -i" docs/',
    ]) {
      assert.deepEqual(touchedAfter({ tool_name: 'Bash', cwd: project, tool_input: { command } }), [], command);
    }
  });
  test('a write outside the project records nothing', () => {
    const outside = tmpDir();
    fs.writeFileSync(path.join(outside, 'x.ts'), '');
    try {
      assert.deepEqual(
        touchedAfter({ tool_name: 'Bash', cwd: outside, tool_input: { command: 'echo 1 > x.ts' } }),
        [],
      );
    } finally {
      rmrf(outside);
    }
  });
});

// Prettier is the project's own (node_modules/.bin/prettier). The stub records how it was
// called, so the tests need no install.
describe('post-edit formats with the project\'s Prettier, and does nothing without it', () => {
  const STUB = '#!/usr/bin/env bash\nprintf \'%s|%s\\n\' "$PWD" "$*" >> "$(dirname "$0")/../../prettier.log"\n';
  const sources = {
    'client/src/app/a.ts': '',
    'client/src/app/a.html': '',
    'client/src/styles.css': '',
    'server/app.ts': '',
    'server/engine/tutor-rules.md': '',
    'shared/api.ts': '',
    'tests/server/x.test.ts': '',
    'client/node_modules/x/index.ts': '',
    'docs/scenarios.md': '',
    'package.json': '{}',
    'notes.ts': '',
  };
  const withPrettier = writeTree(tmpDir('la-fmt-'), { ...sources, 'node_modules/.bin/prettier': STUB });
  const without = writeTree(tmpDir('la-nofmt-'), sources);
  after(() => [withPrettier, without].forEach(rmrf));

  const log = path.join(withPrettier, 'prettier.log');
  const formatted = (rel, root = withPrettier) => {
    fs.rmSync(log, { force: true });
    touchedAfter({ tool_name: 'Edit', tool_input: { file_path: `${root}/${rel}` } }, root);
    return fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [];
  };

  test('a .ts, .html or .css file of the four areas is written back, from the root', () => {
    for (const rel of ['client/src/app/a.ts', 'client/src/app/a.html', 'client/src/styles.css', 'server/app.ts', 'shared/api.ts', 'tests/server/x.test.ts']) {
      assert.deepEqual(formatted(rel), [`${withPrettier}|--write --log-level warn ${rel}`], rel);
    }
  });

  test('markdown (prompt text), root files, docs and dependency output are left alone', () => {
    for (const rel of ['server/engine/tutor-rules.md', 'docs/scenarios.md', 'package.json', 'notes.ts', 'client/node_modules/x/index.ts']) {
      assert.deepEqual(formatted(rel), [], rel);
    }
  });

  test('a file written through Bash is formatted as well', () => {
    fs.rmSync(log, { force: true });
    touchedAfter({ tool_name: 'Bash', cwd: withPrettier, tool_input: { command: 'echo "export {};" > server/app.ts' } }, withPrettier);
    assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), [`${withPrettier}|--write --log-level warn server/app.ts`]);
  });

  test('without Prettier installed the edit is recorded and nothing else happens', () => {
    assert.deepEqual(
      touchedAfter({ tool_name: 'Edit', tool_input: { file_path: `${without}/server/app.ts` } }, without),
      ['server/app.ts'],
    );
    assert.equal(fs.existsSync(path.join(without, 'prettier.log')), false);
  });
});

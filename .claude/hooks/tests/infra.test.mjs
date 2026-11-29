import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INFRA_DIR, REPO_ROOT } from './helpers.mjs';

// Contract tests over the infra files themselves: things a reviewer would only
// notice after a bad session.

function frontmatterBlock(file) {
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  assert.ok(m, `${file} has no frontmatter`);
  return m[1];
}

function frontmatter(file) {
  const out = {};
  for (const line of frontmatterBlock(file).split('\n')) {
    const kv = line.match(/^([a-zA-Z-]+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return out;
}

// The `paths:` list of a rule frontmatter (the globs that load it on its own).
function pathsOf(file) {
  const lines = frontmatterBlock(file).split('\n');
  const start = lines.findIndex((l) => /^paths:\s*$/.test(l));
  if (start < 0) return [];
  const globs = [];
  for (const l of lines.slice(start + 1)) {
    const g = l.match(/^\s+-\s+"?([^"]+?)"?\s*$/);
    if (!g) break;
    globs.push(g[1]);
  }
  return globs;
}

// A YAML plain scalar may not start with an indicator (`[` makes a list, `{` a map,
// `"`/`'`/`*`/`&`/`!`/`|`/`>`/`%`/`@` are syntax) and may not contain `: ` or ` #`.
// Anything else needs double quotes. 2026-11-02: unquoted `[task-name]` hints parsed as
// lists and Claude Code reported "The 'argument-hint' attribute must be a string".
function unsafePlainScalars(file) {
  const bad = [];
  for (const line of frontmatterBlock(file).split('\n')) {
    const kv = line.match(/^([a-zA-Z-]+):\s+(.*)$/);
    if (!kv) continue;
    const v = kv[2];
    if (/^".*"$/.test(v)) continue;
    if (/^['*&!|>%@`[{]/.test(v) || /: | #/.test(v)) bad.push(`${kv[1]}: ${v}`);
  }
  return bad;
}

const settings = JSON.parse(fs.readFileSync(path.join(INFRA_DIR, 'settings.json'), 'utf8'));
const mcp = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.mcp.json'), 'utf8'));
const agentFiles = fs.readdirSync(path.join(INFRA_DIR, 'agents')).filter((f) => f.endsWith('.md'));
const skillDirs = fs.readdirSync(path.join(INFRA_DIR, 'skills'));
const ruleFiles = fs.readdirSync(path.join(INFRA_DIR, 'rules')).filter((f) => f.endsWith('.md'));
const claudeMd = fs.readFileSync(path.join(INFRA_DIR, 'CLAUDE.md'), 'utf8');
const skillText = (d) => fs.readFileSync(path.join(INFRA_DIR, 'skills', d, 'SKILL.md'), 'utf8');

// 2026-11-29: in this repository everything runs on the model of the session. No agent,
// no skill and no setting names a model, so a session's model choice is the only one.
describe('agents and skills run on the model of the session (2026-11-29)', () => {
  test('settings.json sets no subagent model', () => {
    assert.equal(settings.env?.CLAUDE_CODE_SUBAGENT_MODEL, undefined);
    assert.equal(settings.model, undefined);
  });
  test('the agents are the reviewer and the tester, and neither has a model line', () => {
    assert.deepEqual(agentFiles.sort(), ['reviewer.md', 'tester.md']);
    for (const f of agentFiles) {
      assert.doesNotMatch(frontmatterBlock(path.join(INFRA_DIR, 'agents', f)), /^model:/m, `${f}: pins a model`);
    }
  });
  test('no skill has a model line or asks for a subagent on a named model', () => {
    for (const d of skillDirs) {
      assert.doesNotMatch(frontmatterBlock(path.join(INFRA_DIR, 'skills', d, 'SKILL.md')), /^model:/m, `${d}: pins a model`);
      assert.doesNotMatch(skillText(d), /model[:`'" ]+\s*["'`]?(opus|sonnet|haiku|fable)/i, `${d}: names a model`);
    }
  });
});

describe('the agents cannot edit files', () => {
  for (const f of ['reviewer.md', 'tester.md']) {
    test(`${f} disallows Write, Edit and NotebookEdit`, () => {
      const fm = frontmatter(path.join(INFRA_DIR, 'agents', f));
      assert.equal(fm.name, f.replace(/\.md$/, ''));
      for (const tool of ['Write', 'Edit', 'NotebookEdit']) assert.match(fm.disallowedTools, new RegExp(`\\b${tool}\\b`));
      assert.ok(fm.description && fm.description.length > 20, `${f}: thin description`);
    });
  }
});

describe('settings.json contract', () => {
  test('attribution trailers are off (user rule: never add Claude credits)', () => {
    assert.equal(settings.attribution, false);
  });
  test('post-edit runs for Bash as well as Edit|Write (2026-11-01 bypass-mode edits invisible)', () => {
    const matchers = settings.hooks.PostToolUse.map((h) => h.matcher);
    assert.ok(matchers.includes('Bash'), matchers.join(', '));
    assert.ok(matchers.some((m) => /Edit/.test(m) && /Write/.test(m)), matchers.join(', '));
    for (const h of settings.hooks.PostToolUse) {
      for (const c of h.hooks) assert.match(c.command, /post-edit\.sh/);
    }
  });
  test('every hook script named in settings.json exists and is executable', () => {
    for (const event of Object.values(settings.hooks)) {
      for (const group of event) {
        for (const h of group.hooks) {
          const rel = h.command.match(/\.claude\/(hooks\/[a-z-]+\.sh)/)?.[1];
          assert.ok(rel, h.command);
          const p = path.join(INFRA_DIR, rel);
          assert.ok(fs.existsSync(p), p);
          assert.ok(fs.statSync(p).mode & 0o111, `${p} is not executable`);
        }
      }
    }
  });
  test('the key file is out of reach of the Read and Edit tools', () => {
    assert.ok(settings.permissions.deny.includes('Read(./.env)'));
    assert.ok(settings.permissions.deny.includes('Edit(./.env)'));
  });
});

describe('.mcp.json holds the three servers of the harness', () => {
  test('playwright, context7 and the Angular CLI server, nothing else', () => {
    assert.deepEqual(Object.keys(mcp.mcpServers).sort(), ['angular-cli', 'context7', 'playwright']);
  });
  test('the Angular CLI server is npx -y @angular/cli mcp', () => {
    assert.equal(mcp.mcpServers['angular-cli'].command, 'npx');
    assert.deepEqual(mcp.mcpServers['angular-cli'].args, ['-y', '@angular/cli', 'mcp']);
  });
});

describe('/guard skill contract', () => {
  const fm = frontmatter(path.join(INFRA_DIR, 'skills', 'guard', 'SKILL.md'));
  test('is user-invoked only', () => {
    assert.equal(fm['disable-model-invocation'], 'true');
    assert.equal(fm.name, 'guard');
  });
  test('may only run guard-ctl.sh', () => {
    assert.match(fm['allowed-tools'], /guard-ctl\.sh/);
    assert.doesNotMatch(fm['allowed-tools'], /Bash\(\*\)|Bash\(bash \*\)/);
  });
  test('guard-ctl.sh exists and is executable', () => {
    const p = path.join(INFRA_DIR, 'hooks', 'guard-ctl.sh');
    assert.ok(fs.statSync(p).mode & 0o111);
  });
});

describe('skill frontmatter hygiene', () => {
  test('the skills are the eight this repository keeps', () => {
    assert.deepEqual(skillDirs.sort(), ['check', 'diagnose', 'guard', 'handoff', 'phase-review', 'resume', 'task-plan', 'tdd']);
  });
  test('every skill has a name matching its folder and a description', () => {
    for (const d of skillDirs) {
      const fm = frontmatter(path.join(INFRA_DIR, 'skills', d, 'SKILL.md'));
      assert.equal(fm.name, d);
      assert.ok(fm.description && fm.description.length > 20, `${d}: thin description`);
    }
  });
  // 2026-11-02: autocomplete showed `/ship <task-name>` next to `/resume [task-name]`.
  // Claude Code's own convention for argument-hint is square brackets ([issue-number],
  // add [tagId] | remove [tagId]); angle brackets are not part of it.
  test('argument hints use the autocomplete convention: [arg], never <arg> (2026-11-02 mixed hints)', () => {
    let hinted = 0;
    for (const d of skillDirs) {
      const fm = frontmatter(path.join(INFRA_DIR, 'skills', d, 'SKILL.md'));
      if (!fm['argument-hint']) continue;
      hinted++;
      assert.doesNotMatch(fm['argument-hint'], /[<>]/, `${d}: ${fm['argument-hint']}`);
      assert.match(fm['argument-hint'], /^\[.*\]$/, `${d}: ${fm['argument-hint']}`);
    }
    assert.ok(hinted >= 5, `only ${hinted} skills carry an argument-hint`);
  });
  test('every frontmatter value is a valid YAML string: quoted when it starts with [ or holds ": " (2026-11-02 hint parsed as list)', () => {
    const files = [
      ...skillDirs.map((d) => path.join(INFRA_DIR, 'skills', d, 'SKILL.md')),
      ...agentFiles.map((f) => path.join(INFRA_DIR, 'agents', f)),
    ];
    for (const f of files) assert.deepEqual(unsafePlainScalars(f), [], f);
  });
  test('the CLAUDE.md harness section uses the same bracket convention', () => {
    const at = claudeMd.indexOf('## Harness');
    assert.ok(at > 0, 'CLAUDE.md has no Harness section');
    assert.doesNotMatch(claudeMd.slice(at), /\/[a-z-]+ <[^>]+>/);
  });
});

// 2026-11-29: stack knowledge is three path-scoped rules, not stack skills. Each must load
// by itself when a file of its area is touched, and no rule may load always.
describe('the three rules load on their own by path (2026-11-29)', () => {
  const want = {
    'typescript.md': ['**/*.ts'],
    'server.md': ['server/**', 'tests/server/**', 'tests/live/**'],
    'angular.md': ['client/**'],
  };
  test('the rules are typescript, server and angular', () => {
    assert.deepEqual(ruleFiles.sort(), Object.keys(want).sort());
  });
  for (const [file, globs] of Object.entries(want)) {
    test(`rules/${file} is scoped to ${globs.join(', ')}`, () => {
      assert.deepEqual(pathsOf(path.join(INFRA_DIR, 'rules', file)), globs);
    });
  }
  test('task-plan, phase-review and check use the rules and the four areas, and look for no stack skill', () => {
    for (const d of ['task-plan', 'phase-review']) {
      assert.match(skillText(d), /\.claude\/rules\//, `${d}: does not name the rules`);
    }
    for (const d of ['task-plan', 'phase-review', 'check']) {
      for (const area of ['server', 'client', 'shared', 'tests']) {
        assert.match(skillText(d), new RegExp(`\\b${area}\\b`), `${d}: no ${area} area`);
      }
    }
    for (const d of skillDirs) assert.doesNotMatch(skillText(d), /skills\/[a-z]+-[a-z]+\/SKILL\.md|stack skill|domain skill/i, d);
  });
});

// The task plans are part of the submission: /task-plan writes them where /resume, /handoff
// and SessionStart look, and copies the architecture sections the task names, word for word.
describe('/task-plan writes the plan that the other skills and the submission expect', () => {
  const text = skillText('task-plan');
  test('it writes dev/active/<slug>/plan.md and notes.md', () => {
    assert.match(text, /dev\/active\/<slug>\/plan\.md/);
    assert.match(text, /dev\/active\/<slug>\/notes\.md/);
  });
  test('it copies the named ARCHITECTURE.md sections word for word', () => {
    assert.match(text, /word for word/);
    assert.match(text, /ARCHITECTURE\.md/);
    assert.match(text, /section 16/);
  });
  test('notes.md keeps the headings that /resume, /handoff and SessionStart read', () => {
    for (const h of ['## State', '## Next', '## Blockers', '## Last reviewed', '## Log']) assert.ok(text.includes(h), h);
  });
});

describe('the print guard runs at commit as well as at Stop', () => {
  test('hooks/git/pre-commit is executable and runs print-guard.sh on the staged files', () => {
    const p = path.join(INFRA_DIR, 'hooks', 'git', 'pre-commit');
    assert.ok(fs.statSync(p).mode & 0o111, `${p} is not executable`);
    assert.match(fs.readFileSync(p, 'utf8'), /print-guard\.sh" --staged/);
  });
  test('print-guard.sh is executable and CLAUDE.md tells a fresh clone how to enable the pre-commit', () => {
    assert.ok(fs.statSync(path.join(INFRA_DIR, 'hooks', 'print-guard.sh')).mode & 0o111);
    assert.match(claudeMd, /git config core\.hooksPath \.claude\/hooks\/git/);
  });
});

describe('CLAUDE.md stays an index', () => {
  test('at most 100 lines: instructions carry only what the code cannot tell you', () => {
    const n = claudeMd.trimEnd().split('\n').length;
    assert.ok(n <= 100, `${n} lines`);
  });
});

// 2026-11-02 /doctor: the root CLAUDE.md double-loaded with .claude/CLAUDE.md and carried stale
// pointers. Doc references in the tree are relative markdown links, and every target must exist.
describe('doc links resolve', () => {
  const relativeLinks = (file) => [...fs.readFileSync(file, 'utf8').matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)]
    .map((m) => m[1])
    .filter((target) => !/^[a-z]+:/.test(target));
  const brokenIn = (files, base) => files.flatMap((f) => relativeLinks(f)
    .filter((target) => !fs.existsSync(path.resolve(path.dirname(f), target)))
    .map((target) => `${path.relative(base, f)} -> ${target}`));

  const mdFiles = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!['tests', 'state', 'node_modules'].includes(e.name)) walk(p); }
      else if (e.name.endsWith('.md')) mdFiles.push(p);
    }
  })(INFRA_DIR);
  test('every relative markdown link in .claude/**/*.md points at an existing file', () => {
    assert.deepEqual(brokenIn(mdFiles, INFRA_DIR), []);
  });
  // The documents of the submission link to each other and into the tree; a renamed file must not
  // leave a dead link in what the graders read first. README.md, ARCHITECTURE-SUMMARY.md and docs/
  // arrive later: each is checked once it exists.
  test('every relative markdown link in the root documents and docs/*.md resolves', () => {
    const docsDir = path.join(REPO_ROOT, 'docs');
    const files = [
      ...['ARCHITECTURE.md', 'README.md', 'ARCHITECTURE-SUMMARY.md'].map((n) => path.join(REPO_ROOT, n)),
      ...(fs.existsSync(docsDir) ? fs.readdirSync(docsDir).filter((n) => n.endsWith('.md')).map((n) => path.join(docsDir, n)) : []),
    ].filter((f) => fs.existsSync(f));
    assert.ok(files.some((f) => f.endsWith('ARCHITECTURE.md')), 'ARCHITECTURE.md is missing');
    assert.deepEqual(brokenIn(files, REPO_ROOT), []);
  });
  test('CLAUDE.md links the architecture from its own folder', () => {
    assert.match(claudeMd, /\]\(\.\.\/ARCHITECTURE\.md\)/);
  });
  test('exactly one CLAUDE.md loads: the root copy is gone and settings.json excludes nothing', () => {
    assert.equal(settings.claudeMdExcludes, undefined);
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'CLAUDE.md')), false);
  });
});

// This harness was copied from another project twice (2026-11-09, 2026-11-29) and adapted
// each time. Nothing of those projects' stacks, services, containers or documents may
// survive. The pattern is built from parts so this file does not match itself.
describe('no leftovers from the projects this harness was copied from (2026-11-09 and 2026-11-29 adaptations)', () => {
  const first = ['video[- ]insight', '\\bvie\\b', '\\bvie[-_]', '@vie/', 'summari[z]er', '\\bpnpm\\b', 'apps/web', 'mongo',
    'redis', 'qdrant', 'rabbit[m]q', 'langfuse', 'youtube', 'fastify', 'zustand', 'litellm', 'PROJECT-BRIEFING'];
  const second = ['\\bcb[s]\\b', '\\bcb[s]-', 'data[- ]control[s]', '\\bd[c][-_]', 'dot[n]et', 'ms[b]uild', 'c[s]harp', '\\.c[s]proj',
    'py[t]est', 'py[r]ight', '\\bruf[f]\\b', 'fast[a]pi', 'sql[a]lchemy', '\\bsq[l]\\b', 'mssq[l]', 'sqlcm[d]', 'pyproject',
    'glossar[y]', 'contract[s]/', 'dock[e]r', 'contain[e]r', 'impecc[a]ble', 'es[l]int', '\\bng[c]\\b', '\\bweb/', '\\bapi/src',
    'engine/app', 'docs/architectur[e]', 'linter-follow', 'security-audit', '/shi[p]\\b'];
  const leftover = new RegExp([...first, ...second].join('|'), 'i');
  const self = fileURLToPath(import.meta.url);
  test('no file under .claude/ (outside state/ and local settings) or .mcp.json names them', () => {
    const files = [path.join(REPO_ROOT, '.mcp.json')];
    (function walk(dir) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        const rel = path.relative(INFRA_DIR, p);
        if (['state', 'node_modules', 'settings.local.json'].includes(rel) || p === self) continue;
        if (e.isDirectory()) walk(p);
        else files.push(p);
      }
    })(INFRA_DIR);
    const hits = [];
    for (const f of files) {
      fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (leftover.test(line)) hits.push(`${path.relative(REPO_ROOT, f)}:${i + 1}: ${line.trim()}`);
      });
    }
    assert.deepEqual(hits, []);
  });
  test('the removed parts stay removed', () => {
    for (const rel of ['skills/ship', 'skills/impeccable', 'agents/security-auditor.md', 'standards/linter-followups.md']) {
      assert.equal(fs.existsSync(path.join(INFRA_DIR, rel)), false, rel);
    }
  });
  test('session state never reaches a commit: .claude/.gitignore ignores state/', () => {
    assert.match(fs.readFileSync(path.join(INFRA_DIR, '.gitignore'), 'utf8'), /^state\/$/m);
  });
});

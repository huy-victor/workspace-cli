// test/prompt.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { resolveProject } from '../utils/prompt.js';

const REPO = path.dirname(fileURLToPath(import.meta.url)); // .../test
const PROMPT_MODULE = path.join(REPO, '..', 'utils', 'prompt.js');

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-prompt-'));
  fs.mkdirSync(path.join(base, 'Projects', 'alpha'), { recursive: true });
  fs.mkdirSync(path.join(base, 'Projects', 'beta'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('resolveProject with explicit name returns it', () => {
  const base = setup();
  try {
    assert.deepEqual(resolveProject('alpha'), { name: 'alpha' });
  } finally { teardown(base); }
});

test('resolveProject throws on nonexistent explicit project', () => {
  const base = setup();
  try {
    assert.throws(() => resolveProject('nope'), /Project not found/);
  } finally { teardown(base); }
});

test('resolveProject throws when no projects', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-prompt-'));
  process.env.WORKSPACE_ROOT = base; // no Projects/
  try {
    assert.throws(() => resolveProject(undefined), /No projects found/);
  } finally { teardown(base); }
});

// Guided prompt reads stdin. Spawn a subprocess so we can pipe input.
function guidedPick(stdin, base) {
  const script = `
    import { resolveProject } from ${JSON.stringify(pathToFileURL(PROMPT_MODULE).href)};
    const r = resolveProject(undefined);
    console.log('RESULT=' + r.name);
  `;
  return spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    input: stdin,
    encoding: 'utf8',
    env: { ...process.env, WORKSPACE_ROOT: base },
  });
}

test('resolveProject guided: valid number picks project (subprocess)', () => {
  const base = setup();
  try {
    const r = guidedPick('2\n', base);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /RESULT=beta/);
  } finally { teardown(base); }
});

test('resolveProject guided: invalid choice errors', () => {
  const base = setup();
  try {
    const r = guidedPick('99\n', base);
    assert.notEqual(r.status, 0); // resolveProject throws → node exits non-zero
    assert.match(r.stderr, /Invalid choice/);
  } finally { teardown(base); }
});

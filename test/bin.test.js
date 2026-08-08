// test/bin.test.js — smoke tests for bin/workspace.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'workspace.js');

function run(args, env = {}) {
  return spawnSync(process.execPath, [bin, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

// temp workspace with one project "demo"
function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-bin-'));
  fs.mkdirSync(path.join(base, 'Projects', 'demo'), { recursive: true });
  return base;
}
function teardown(base) {
  fs.rmSync(base, { recursive: true, force: true });
}

test('--help exits 0 and lists commands', () => {
  const r = run(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage: workspace/);
  assert.match(r.stdout, /todo/);
  assert.match(r.stdout, /done/);
  assert.match(r.stdout, /project/);
});

test('--version prints version', () => {
  const r = run(['--version']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /0\.1\.0/);
});

test('--root prints workspace root (exists)', () => {
  const base = setup();
  try {
    const r = run(['--root'], { WORKSPACE_ROOT: base });
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), base);
  } finally { teardown(base); }
});

test('--root with missing root → exit 1', () => {
  const r = run(['--root'], { WORKSPACE_ROOT: 'C:\\does-not-exist' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Workspace root not found/);
});

test('unknown device → exit 1 with clear message', () => {
  const r = run(['todo', 'add', 'x'], { COMPUTERNAME: 'WEIRD-PC' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Cannot detect device/);
});

test('WORKSPACE_DEVICE override allows non-listed machine', () => {
  const base = setup();
  try {
    const r = run(['todo', 'add', 'Task X', '--project', 'demo'], {
      COMPUTERNAME: 'SOMETHING', WORKSPACE_DEVICE: 'VICTORHUYPC', WORKSPACE_ROOT: base,
    });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Added todo/);
  } finally { teardown(base); }
});

test('missing workspace root → exit 1 with clear message', () => {
  const r = run(['todo', 'add', 'x'], { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: 'C:\\does-not-exist' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Workspace root not found/);
});

test('no --project + closed stdin → exit 1 with guided prompt (no hang)', () => {
  const base = setup();
  try {
    // run() passes no input → stdin fd closed → resolveProject throws "No project selected"
    const r = run(['todo', 'list'], { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Choose a project/);
    assert.match(r.stderr, /No project selected/);
  } finally { teardown(base); }
});

test('todo add/list/complete roundtrip', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    let r = run(['todo', 'add', 'Do task', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Added todo/);

    r = run(['todo', 'list', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /\[ \] Do task/);

    r = run(['todo', 'complete', 'Do task', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Completed/);

    r = run(['todo', 'list', '--project', 'demo'], env);
    assert.match(r.stdout, /\[x\] Do task/);
  } finally { teardown(base); }
});

test('done add creates entry + list shows it', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    let r = run(['done', 'add', 'Finished X', '--project', 'demo', '--result', 'all good'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Done entry added/);

    r = run(['done', 'list', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Finished X/);
    assert.match(r.stdout, /all good/);
  } finally { teardown(base); }
});

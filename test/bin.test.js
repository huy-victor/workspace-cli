// test/bin.test.js — smoke tests for bin/workspace.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'workspace.js');

function run(args, env = {}) {
  return spawnSync(process.execPath, [bin, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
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

test('--root prints workspace root', () => {
  const r = run(['--root'], { WORKSPACE_ROOT: 'C:\\fake-root' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'C:\\fake-root');
});

test('unknown device → exit 1 with clear message', () => {
  const r = run(['todo'], { COMPUTERNAME: 'WEIRD-PC' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Cannot detect device/);
});

test('WORKSPACE_DEVICE override allows non-listed machine', () => {
  const r = run(['todo'], { COMPUTERNAME: 'SOMETHING', WORKSPACE_DEVICE: 'VICTORHUYPC' });
  // passes device check; fails on unimplemented phase
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Phase 3\/4 commands not implemented/);
  assert.equal(r.stderr.includes('Cannot detect device'), false);
});

test('missing workspace root → exit 1 with clear message', () => {
  const r = run(['todo'], { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: 'C:\\does-not-exist' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Workspace root not found/);
});

test('unimplemented command exits 1 with phase message', () => {
  const r = run(['todo'], { COMPUTERNAME: 'VICTORHUYPC' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Phase 3\/4 commands not implemented/);
});

// test/done.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addDone, listDone, ensureDoneFile, parseDone } from '../utils/done.js';
import { currentMonth } from '../utils/date.js';
import { listTasks, addTask } from '../utils/todo.js';

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-done-'));
  fs.mkdirSync(path.join(base, 'Projects', 'demo'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('addDone creates month file with heading + entry', () => {
  const base = setup();
  try {
    const res = addDone('demo', { task: 'Finish feature' });
    assert.equal(res.added, true);
    const p = ensureDoneFile('demo');
    const content = fs.readFileSync(p, 'utf8');
    assert.match(content, /^# Done$/m);
    assert.match(content, new RegExp(`^## \\[\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}\\]$`, 'm'));
    assert.match(content, /- \[x\] Finish feature/);
  } finally { teardown(base); }
});

test('addDone with optional details writes Goal/Result/Verification', () => {
  const base = setup();
  try {
    addDone('demo', { task: 'Fix bug', goal: 'g', result: 'r', verification: 'v' });
    const content = fs.readFileSync(ensureDoneFile('demo'), 'utf8');
    assert.match(content, /- \*\*Goal:\*\* g/);
    assert.match(content, /- \*\*Final result:\*\* r/);
    assert.match(content, /- \*\*Verification:\*\* v/);
  } finally { teardown(base); }
});

test('addDone with fromTodo marks task complete in todo.md', () => {
  const base = setup();
  try {
    addTask('demo', 'Ship it');
    const res = addDone('demo', { task: 'Ship it', fromTodo: true });
    assert.equal(res.added, true);
    const tasks = listTasks('demo');
    assert.equal(tasks[0].checked, true);
  } finally { teardown(base); }
});

test('addDone fromTodo with task not in todo returns notInTodo', () => {
  const base = setup();
  try {
    const res = addDone('demo', { task: 'Ghost task', fromTodo: true });
    assert.equal(res.notInTodo, true);
    assert.equal(res.added, false);
  } finally { teardown(base); }
});

test('listDone returns parsed entries; empty when missing', () => {
  const base = setup();
  try {
    assert.deepEqual(listDone('demo'), []);
    addDone('demo', { task: 'T1' });
    const entries = listDone('demo', currentMonth());
    assert.equal(entries.length, 1);
    assert.equal(entries[0].task, 'T1');
    assert.match(entries[0].heading, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  } finally { teardown(base); }
});

test('parseDone handles multi-entry file', () => {
  const content = `# Done

## [2026-08-01 10:00]
- [x] A
  - **Goal:** ga

## [2026-08-01 11:00]
- [x] B
  - **Final result:** rb
  - **Verification:** vb
`;
  const entries = parseDone(content);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].task, 'A');
  assert.equal(entries[0].goal, 'ga');
  assert.equal(entries[1].task, 'B');
  assert.equal(entries[1].result, 'rb');
  assert.equal(entries[1].verification, 'vb');
});

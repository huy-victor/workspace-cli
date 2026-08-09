// test/log.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addLog, listLog, ensureLogFile, parseLog } from '../utils/log.js';
import { currentMonth } from '../utils/date.js';

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-log-'));
  fs.mkdirSync(path.join(base, 'Projects', 'demo'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('addLog creates month file with heading + Device/Done/Next', () => {
  const base = setup();
  try {
    const res = addLog('demo', { done: 'did X', next: 'do Y' });
    assert.equal(res.added, true);
    const p = ensureLogFile('demo');
    const content = fs.readFileSync(p, 'utf8');
    assert.match(content, /Timestamps and device detection are automatic/);
    assert.match(content, /# demo Work Log/);
    assert.match(content, new RegExp(`^## \\[\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}\\]$`, 'm'));
    assert.match(content, /- \*\*Device:\*\* /);
    assert.match(content, /- \*\*Done:\*\* did X/);
    assert.match(content, /- \*\*Next:\*\* do Y/);
  } finally { teardown(base); }
});

test('addLog with notes writes Notes line', () => {
  const base = setup();
  try {
    addLog('demo', { done: 'd', next: 'n', notes: 'note here' });
    const content = fs.readFileSync(ensureLogFile('demo'), 'utf8');
    assert.match(content, /- \*\*Notes:\*\* note here/);
  } finally { teardown(base); }
});

test('listLog empty when missing; parses after add', () => {
  const base = setup();
  try {
    assert.deepEqual(listLog('demo'), []);
    addLog('demo', { done: 'did', next: 'next' });
    const entries = listLog('demo', currentMonth());
    assert.equal(entries.length, 1);
    assert.equal(entries[0].done, 'did');
    assert.equal(entries[0].next, 'next');
    assert.ok(entries[0].device.length > 0);
  } finally { teardown(base); }
});

test('parseLog handles multi-entry file', () => {
  const content = `# demo Work Log

## [2026-08-01 09:00]
- **Device:** VICTORHUYPC
  - **Done:** task 1
  - **Next:** task 2

## [2026-08-01 10:00]
- **Device:** VICTORHUYDELL
  - **Done:** task 3
  - **Next:** task 4
  - **Notes:** with note
`;
  const entries = parseLog(content);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].device, 'VICTORHUYPC');
  assert.equal(entries[0].done, 'task 1');
  assert.equal(entries[1].device, 'VICTORHUYDELL');
  assert.equal(entries[1].notes, 'with note');
});

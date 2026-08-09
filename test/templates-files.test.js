// test/templates-files.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { todoTemplate, doneTemplate, worklogTemplate, doneEntry, worklogEntry } from '../utils/templates.js';
import { readFile, ensureFile, appendText, ensureDatedHeadingAndAppend } from '../utils/files.js';

test('templates produce expected skeletons', () => {
  const todo = todoTemplate('demo');
  assert.match(todo, /^# demo To-Do/);
  assert.match(todo, /Managed by workspace CLI/);
  const done = doneTemplate();
  assert.equal(done.trim(), '# Done');
  const wl = worklogTemplate('demo');
  assert.match(wl, /Timestamps and device detection are automatic/);
  assert.match(wl, /# demo Work Log/);
});

test('doneEntry includes optional details', () => {
  const e = doneEntry('Fix bug', { goal: 'g', result: 'r', verification: 'v' });
  assert.match(e, /^- \[x\] Fix bug$/m);
  assert.match(e, /- \*\*Goal:\*\* g/);
  assert.match(e, /- \*\*Final result:\*\* r/);
  assert.match(e, /- \*\*Verification:\*\* v/);
  const e2 = doneEntry('Task');
  assert.equal(e2, '- [x] Task');
});

test('worklogEntry includes device/done/next/notes', () => {
  const e = worklogEntry({ deviceName: 'VICTORHUYPC', done: 'd', next: 'n', notes: 'note' });
  assert.match(e, /- \*\*Device:\*\* VICTORHUYPC/);
  assert.match(e, /- \*\*Done:\*\* d/);
  assert.match(e, /- \*\*Next:\*\* n/);
  assert.match(e, /- \*\*Notes:\*\* note/);
  const e2 = worklogEntry({ deviceName: 'X', done: 'd', next: 'n' });
  assert.equal(e2.includes('Notes'), false);
});

test('ensureFile creates with content, then no-op', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  const f = path.join(dir, 'sub', 'a.md');
  assert.equal(ensureFile(f, '# hi\n'), true);
  assert.equal(fs.readFileSync(f, 'utf8'), '# hi\n');
  assert.equal(ensureFile(f, '# other\n'), false);
  assert.equal(fs.readFileSync(f, 'utf8'), '# hi\n');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('appendText appends', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  const f = path.join(dir, 'a.md');
  ensureFile(f, 'line1\n');
  appendText(f, 'line2\n');
  assert.equal(fs.readFileSync(f, 'utf8'), 'line1\nline2\n');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ensureDatedHeadingAndAppend: new heading at end', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  const f = path.join(dir, 'done.md');
  ensureFile(f, '# Done\n');
  const r = ensureDatedHeadingAndAppend(f, '2026-07-04 10:00', ['- [x] A', '  - **Goal:** g']);
  assert.equal(r.created, true);
  const c = fs.readFileSync(f, 'utf8');
  assert.match(c, /^## \[2026-07-04 10:00\]$/m);
  assert.match(c, /- \[x\] A/);
  assert.match(c, /- \*\*Goal:\*\* g/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ensureDatedHeadingAndAppend: same minute appends under heading', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  const f = path.join(dir, 'done.md');
  ensureFile(f, '# Done\n');
  ensureDatedHeadingAndAppend(f, '2026-07-04 10:00', ['- [x] A']);
  const r = ensureDatedHeadingAndAppend(f, '2026-07-04 10:00', ['- [x] B']);
  assert.equal(r.created, false);
  const c = fs.readFileSync(f, 'utf8');
  // exactly one heading
  assert.equal((c.match(/^## \[2026-07-04 10:00\]$/gm) || []).length, 1);
  // append order preserved: A then B under the heading
  const block = c.match(/## \[2026-07-04 10:00\]\n([\s\S]*?)(?=\n## \[|\s*$)/)[1];
  const idxA = block.indexOf('- [x] A');
  const idxB = block.indexOf('- [x] B');
  assert.ok(idxA >= 0 && idxB > idxA, 'entries must be appended in order (A then B)');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('readFile returns null when missing', () => {
  assert.equal(readFile('C:\\definitely\\missing\\file.md'), null);
});

test('ensureDatedHeadingAndAppend escapes special chars in heading', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  const f = path.join(dir, 'done.md');
  ensureFile(f, '# Done\n');
  const heading = '2026-07-04 10:00+07:00 (UTC+7)'; // contains + ( ) regex metachars
  const r = ensureDatedHeadingAndAppend(f, heading, ['- [x] A']);
  assert.equal(r.created, true);
  const c = fs.readFileSync(f, 'utf8');
  assert.match(c, new RegExp(`^## \\[${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]$`, 'm'));
  assert.match(c, /- \[x\] A/);
  fs.rmSync(dir, { recursive: true, force: true });
});

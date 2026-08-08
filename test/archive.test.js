// test/archive.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { archiveMonth } from '../utils/archive.js';

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-arch-'));
  const proj = path.join(base, 'Projects', 'demo');
  fs.mkdirSync(path.join(proj, 'Archived'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return { base, proj };
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('archiveMonth without month archives all older than current', () => {
  const { base, proj } = setup();
  try {
    fs.writeFileSync(path.join(proj, '2026-05-done.md'), 'a');
    fs.writeFileSync(path.join(proj, '2026-06-work-log.md'), 'b');
    fs.writeFileSync(path.join(proj, '2026-07-done.md'), 'c');
    // current month file left in root (we don't know it here; use 2026-07 as "older than now")
    const res = archiveMonth('demo'); // default: all older than currentMonth()
    // current month is 2026-08 in this env; 2026-05/06/07 all older → archived
    assert.ok(res.archived.length >= 2);
    assert.ok(fs.existsSync(path.join(proj, 'Archived', '2026-05-done.md')));
    assert.ok(fs.existsSync(path.join(proj, 'Archived', '2026-06-work-log.md')));
    assert.ok(fs.existsSync(path.join(proj, 'Archived', '2026-07-done.md')));
  } finally { teardown(base); }
});

test('archiveMonth with specific month archives only that month', () => {
  const { base, proj } = setup();
  try {
    fs.writeFileSync(path.join(proj, '2026-05-done.md'), 'a');
    fs.writeFileSync(path.join(proj, '2026-06-done.md'), 'b');
    const res = archiveMonth('demo', '2026-05');
    assert.equal(res.archived.length, 1);
    assert.equal(path.basename(res.archived[0].to), '2026-05-done.md');
    assert.ok(fs.existsSync(path.join(proj, '2026-06-done.md')));
  } finally { teardown(base); }
});

test('archiveMonth on missing project returns error', () => {
  const { base } = setup();
  try {
    const res = archiveMonth('nope');
    assert.ok(res.error);
  } finally { teardown(base); }
});

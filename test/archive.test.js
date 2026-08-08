// test/archive.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { archiveMonth, archiveAll } from '../utils/archive.js';
import { currentMonth } from '../utils/date.js';

function monthOffset(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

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
    const m1 = monthOffset(3); // 3 months ago
    const m2 = monthOffset(2);
    const m3 = monthOffset(1);
    fs.writeFileSync(path.join(proj, `${m1}-done.md`), 'a');
    fs.writeFileSync(path.join(proj, `${m2}-work-log.md`), 'b');
    fs.writeFileSync(path.join(proj, `${m3}-done.md`), 'c');
    fs.writeFileSync(path.join(proj, `${currentMonth()}-done.md`), 'cur'); // current stays
    const res = archiveMonth('demo');
    assert.equal(res.archived.length, 3);
    assert.ok(fs.existsSync(path.join(proj, 'Archived', `${m1}-done.md`)));
    assert.ok(fs.existsSync(path.join(proj, 'Archived', `${m2}-work-log.md`)));
    assert.ok(fs.existsSync(path.join(proj, 'Archived', `${m3}-done.md`)));
    // current month stays in root
    assert.ok(fs.existsSync(path.join(proj, `${currentMonth()}-done.md`)));
    assert.ok(!fs.existsSync(path.join(proj, 'Archived', `${currentMonth()}-done.md`)));
  } finally { teardown(base); }
});

test('archiveMonth with specific month archives only that month', () => {
  const { base, proj } = setup();
  try {
    const m1 = monthOffset(3);
    const m2 = monthOffset(2);
    fs.writeFileSync(path.join(proj, `${m1}-done.md`), 'a');
    fs.writeFileSync(path.join(proj, `${m2}-done.md`), 'b');
    const res = archiveMonth('demo', m1);
    assert.equal(res.archived.length, 1);
    assert.equal(path.basename(res.archived[0].to), `${m1}-done.md`);
    assert.ok(fs.existsSync(path.join(proj, `${m2}-done.md`)));
  } finally { teardown(base); }
});

test('archiveMonth on missing project returns error', () => {
  const { base } = setup();
  try {
    const res = archiveMonth('nope');
    assert.ok(res.error);
  } finally { teardown(base); }
});

test('archiveMonth invalid month returns error', () => {
  const { base } = setup();
  try {
    const res = archiveMonth('demo', '2026-5');
    assert.ok(res.error);
    assert.match(res.error, /YYYY-MM/);
  } finally { teardown(base); }
});

test('archiveMonth is idempotent (does not clobber existing archive)', () => {
  const { base, proj } = setup();
  try {
    const m1 = monthOffset(3);
    fs.writeFileSync(path.join(proj, `${m1}-done.md`), 'a');
    fs.writeFileSync(path.join(proj, 'Archived', `${m1}-done.md`), 'existing');
    const res = archiveMonth('demo', m1);
    assert.equal(res.archived.length, 0); // already archived → skipped
    assert.equal(fs.readFileSync(path.join(proj, 'Archived', `${m1}-done.md`), 'utf8'), 'existing');
  } finally { teardown(base); }
});

test('archiveAll scans every project', () => {
  const { base, proj } = setup();
  try {
    // add a second project
    const proj2 = path.join(base, 'Projects', 'other');
    fs.mkdirSync(path.join(proj2, 'Archived'), { recursive: true });
    const m1 = monthOffset(3);
    fs.writeFileSync(path.join(proj, `${m1}-done.md`), 'a'); // demo: old file
    fs.writeFileSync(path.join(proj2, `${m1}-work-log.md`), 'b'); // other: old file
    const { results } = archiveAll();
    // results has entries for all projects (demo + other); both archived old files
    const demoRes = results.find((r) => r.project === 'demo');
    const otherRes = results.find((r) => r.project === 'other');
    assert.ok(demoRes, 'demo in results');
    assert.ok(otherRes, 'other in results');
    assert.equal(demoRes.archived.length, 1);
    assert.equal(otherRes.archived.length, 1);
    assert.ok(fs.existsSync(path.join(proj, 'Archived', `${m1}-done.md`)));
    assert.ok(fs.existsSync(path.join(proj2, 'Archived', `${m1}-work-log.md`)));
  } finally { teardown(base); }
});

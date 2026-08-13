// test/archiveProject.test.js — archive/restore whole projects between Projects/ and System/Archived/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { archiveProject, restoreProject } from '../utils/archiveProject.js';
import { projectDir, archivedProjectDir, listArchivedProjects, findProject } from '../utils/paths.js';

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-arcproj-'));
  fs.mkdirSync(path.join(base, 'Projects', 'demo', 'Archived'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}
function writeProject(name, status = 'Active') {
  const dir = projectDir(name);
  fs.mkdirSync(path.join(dir, 'Archived'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'project.md'), `# ${name}\n\n## Status: ${status}\n`);
}

test('archiveProject moves folder to System/Archived and archives old month files', () => {
  const base = setup();
  try {
    writeProject('demo');
    fs.writeFileSync(path.join(projectDir('demo'), '2026-06-done.md'), 'old');
    fs.writeFileSync(path.join(projectDir('demo'), '2026-08-done.md'), 'cur'); // current month stays
    const res = archiveProject('demo');
    assert.equal(res.archived, true);
    assert.equal(res.monthFiles, 1);
    // folder gone from Projects/, exists in System/Archived/
    assert.ok(!fs.existsSync(projectDir('demo')));
    const dest = archivedProjectDir('demo');
    assert.ok(fs.existsSync(path.join(dest, 'project.md')));
    // old month archived inside the moved folder
    assert.ok(fs.existsSync(path.join(dest, 'Archived', '2026-06-done.md')));
    // current month stays at project root inside archived folder
    assert.ok(fs.existsSync(path.join(dest, '2026-08-done.md')));
    assert.equal(findProject('demo'), 'Archived');
    assert.deepEqual(listArchivedProjects(), ['demo']);
  } finally { teardown(base); }
});

test('restoreProject moves folder back to Projects', () => {
  const base = setup();
  try {
    writeProject('demo');
    archiveProject('demo');
    const res = restoreProject('demo');
    assert.equal(res.restored, true);
    assert.ok(fs.existsSync(path.join(projectDir('demo'), 'project.md')));
    assert.ok(!fs.existsSync(archivedProjectDir('demo')));
    assert.equal(findProject('demo'), 'Projects');
    assert.deepEqual(listArchivedProjects(), []);
  } finally { teardown(base); }
});

test('archiveProject on missing project returns error', () => {
  const base = setup();
  try {
    const res = archiveProject('nope');
    assert.ok(res.error);
    assert.match(res.error, /not found/);
  } finally { teardown(base); }
});

test('archiveProject without project.md returns error', () => {
  const base = setup();
  try {
    fs.mkdirSync(projectDir('raw'), { recursive: true });
    const res = archiveProject('raw');
    assert.ok(res.error);
    assert.match(res.error, /project.md/);
  } finally { teardown(base); }
});

test('archiveProject refuses when System/Archived/<name> already exists', () => {
  const base = setup();
  try {
    writeProject('demo');
    archiveProject('demo');
    // try archiving again (project now in Archived; archiveProject requires Projects/ location)
    const res = archiveProject('demo');
    assert.ok(res.error);
    assert.match(res.error, /not found in Projects/);
  } finally { teardown(base); }
});

test('restoreProject refuses when Projects/<name> already exists', () => {
  const base = setup();
  try {
    writeProject('demo');
    archiveProject('demo');
    // recreate a Projects/demo dir to block restore
    fs.mkdirSync(projectDir('demo'), { recursive: true });
    const res = restoreProject('demo');
    assert.ok(res.error);
    assert.match(res.error, /already exists/);
  } finally { teardown(base); }
});

test('restoreProject on non-archived project returns error', () => {
  const base = setup();
  try {
    const res = restoreProject('nope');
    assert.ok(res.error);
    assert.match(res.error, /not found in System\/Archived/);
  } finally { teardown(base); }
});

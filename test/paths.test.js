// test/paths.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  workspaceRoot, projectsDir, projectDir, listProjects, projectExists,
  isValidProjectName, monthFileName, autoArchive,
} from '../utils/paths.js';

test('workspaceRoot uses env then default', () => {
  const prev = process.env.WORKSPACE_ROOT;
  process.env.WORKSPACE_ROOT = 'C:\\ws';
  assert.equal(workspaceRoot(), 'C:\\ws');
  delete process.env.WORKSPACE_ROOT;
  assert.equal(workspaceRoot(), 'P:\\Experiment-Zone');
  if (prev === undefined) delete process.env.WORKSPACE_ROOT;
  else process.env.WORKSPACE_ROOT = prev;
});

test('path helpers join correctly', () => {
  assert.equal(projectsDir(), path.join(workspaceRoot(), 'Projects'));
  assert.equal(projectDir('abc'), path.join(projectsDir(), 'abc'));
});

test('listProjects returns only dirs, sorted', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  fs.mkdirSync(path.join(base, 'Projects', 'b-proj'), { recursive: true });
  fs.mkdirSync(path.join(base, 'Projects', 'a-proj'), { recursive: true });
  fs.writeFileSync(path.join(base, 'Projects', 'not-a-dir.md'), 'x');
  process.env.WORKSPACE_ROOT = base;
  try {
    assert.deepEqual(listProjects(), ['a-proj', 'b-proj']);
    assert.equal(projectExists('a-proj'), true);
    assert.equal(projectExists('nope'), false);
  } finally {
    delete process.env.WORKSPACE_ROOT;
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('listProjects on missing dir returns []', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  process.env.WORKSPACE_ROOT = base; // no Projects/ inside
  try {
    assert.deepEqual(listProjects(), []);
  } finally {
    delete process.env.WORKSPACE_ROOT;
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('isValidProjectName kebab-case only', () => {
  assert.equal(isValidProjectName('workspace-cli'), true);
  assert.equal(isValidProjectName('a'), true);
  assert.equal(isValidProjectName('a-b-c'), true);
  assert.equal(isValidProjectName('Workspace-Cli'), false);
  assert.equal(isValidProjectName('a--b'), false);
  assert.equal(isValidProjectName('-ab'), false);
  assert.equal(isValidProjectName('ab-'), false);
  assert.equal(isValidProjectName('a b'), false);
  assert.equal(isValidProjectName(''), false);
});

test('monthFileName format', () => {
  assert.equal(monthFileName('done', '2026-07'), '2026-07-done.md');
  assert.equal(monthFileName('work-log', '2026-08'), '2026-08-work-log.md');
});

test('autoArchive moves older month files, keeps current/future', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  const proj = path.join(base, 'Projects', 'demo');
  fs.mkdirSync(path.join(proj, 'Archived'), { recursive: true });
  fs.writeFileSync(path.join(proj, '2026-05-done.md'), 'a');
  fs.writeFileSync(path.join(proj, '2026-06-work-log.md'), 'b');
  fs.writeFileSync(path.join(proj, '2026-07-done.md'), 'c');
  fs.writeFileSync(path.join(proj, '2026-08-done.md'), 'd'); // future
  fs.writeFileSync(path.join(proj, 'todo.md'), 'x'); // not month file
  process.env.WORKSPACE_ROOT = base;
  try {
    const moved = autoArchive('demo', 'done', '2026-07');
    assert.equal(moved.length, 1);
    assert.equal(path.basename(moved[0].to), '2026-05-done.md');
    assert.equal(fs.existsSync(path.join(proj, '2026-05-done.md')), false);
    assert.equal(fs.existsSync(path.join(proj, 'Archived', '2026-05-done.md')), true);
    // non-target prefix untouched, current month untouched, future untouched
    assert.equal(fs.existsSync(path.join(proj, '2026-06-work-log.md')), true);
    assert.equal(fs.existsSync(path.join(proj, '2026-07-done.md')), true);
    assert.equal(fs.existsSync(path.join(proj, '2026-08-done.md')), true);
    assert.equal(fs.existsSync(path.join(proj, 'todo.md')), true);
  } finally {
    delete process.env.WORKSPACE_ROOT;
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('autoArchive handles missing project dir', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-'));
  process.env.WORKSPACE_ROOT = base;
  try {
    assert.deepEqual(autoArchive('missing', 'done', '2026-07'), []);
  } finally {
    delete process.env.WORKSPACE_ROOT;
    fs.rmSync(base, { recursive: true, force: true });
  }
});

// test/project.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initProject, listAllProjects, getStatus, setStatus } from '../utils/project.js';
import { projectDir, projectExists, archivedProjectDir } from '../utils/paths.js';
function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-proj-'));
  fs.mkdirSync(path.join(base, 'Projects'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('initProject scaffolds structure + project.md', () => {
  const base = setup();
  try {
    const res = initProject({ name: 'my-proj', desc: 'A test project' });
    assert.equal(res.created, true);
    const dir = projectDir('my-proj');
    assert.ok(fs.existsSync(path.join(dir, 'todo.md')));
    assert.ok(fs.existsSync(path.join(dir, 'Archived')));
    assert.ok(fs.existsSync(path.join(dir, 'artifacts')));
    const meta = fs.readFileSync(path.join(dir, 'project.md'), 'utf8');
    assert.match(meta, /^# my-proj$/m);
    assert.match(meta, /## Status: Active/);
    assert.match(meta, /A test project/);
  } finally { teardown(base); }
});

test('initProject rejects invalid name + duplicate', () => {
  const base = setup();
  try {
    let res = initProject({ name: 'Bad Name' });
    assert.equal(res.created, false);
    assert.match(res.reason, /kebab-case/);
    res = initProject({ name: 'ok-proj' });
    assert.equal(res.created, true);
    res = initProject({ name: 'ok-proj' });
    assert.equal(res.created, false);
    assert.match(res.reason, /already exists/);
  } finally { teardown(base); }
});

test('listAllProjects returns created projects', () => {
  const base = setup();
  try {
    initProject({ name: 'beta' });
    initProject({ name: 'alpha' });
    assert.deepEqual(listAllProjects(), ['alpha', 'beta']);
  } finally { teardown(base); }
});

test('getStatus reads Status line', () => {
  const base = setup();
  try {
    initProject({ name: 'p1' });
    const st = getStatus('p1');
    assert.equal(st.status, 'Active');
  } finally { teardown(base); }
});

test('setStatus updates Status line; invalid rejected', () => {
  const base = setup();
  try {
    initProject({ name: 'p1' });
    const res = setStatus('p1', 'Done');
    assert.equal(res.status, 'Done');
    assert.equal(getStatus('p1').status, 'Done');
    const bad = setStatus('p1', 'Whatever');
    assert.ok(bad.error);
  } finally { teardown(base); }
});

test('setStatus on project without project.md returns error (no throw)', () => {
  const base = setup();
  try {
    // create dir without project.md
    fs.mkdirSync(projectDir('raw'), { recursive: true });
    const res = setStatus('raw', 'Active');
    assert.ok(res.error);
    assert.match(res.error, /project init/);
  } finally { teardown(base); }
});

test('setStatus appends Status when line missing but has title', () => {
  const base = setup();
  try {
    fs.mkdirSync(projectDir('p2'), { recursive: true });
    fs.writeFileSync(path.join(projectDir('p2'), 'project.md'), '# p2\n\nSome description\n');
    const res = setStatus('p2', 'Satisfied');
    assert.equal(res.status, 'Satisfied');
    const st = getStatus('p2');
    assert.equal(st.status, 'Satisfied');
  } finally { teardown(base); }
});

test('setStatus normalizes legacy two-line Status fields, including UTF-8 BOM files', () => {
  const base = setup();
  try {
    fs.mkdirSync(projectDir('legacy'), { recursive: true });
    const file = path.join(projectDir('legacy'), 'project.md');
    fs.writeFileSync(file, '\uFEFF# legacy\n\n## Status\n**Satisfied** — old note\n\n## Requirements\n');
    assert.equal(getStatus('legacy').status, 'Satisfied');
    const res = setStatus('legacy', 'Active');
    assert.equal(res.status, 'Active');
    assert.equal(getStatus('legacy').status, 'Active');
    const meta = fs.readFileSync(file, 'utf8');
    assert.match(meta, /## Status: Active/);
    assert.doesNotMatch(meta, /## Status\n/);
    assert.match(meta, /old note/);
  } finally { teardown(base); }
});

test('setStatus resolves a duplicate legacy Status heading without dropping its notes', () => {
  const base = setup();
  try {
    fs.mkdirSync(projectDir('duplicate'), { recursive: true });
    const file = path.join(projectDir('duplicate'), 'project.md');
    fs.writeFileSync(file, '# duplicate\n\n## Status: Satisfied\n\n## Status\nActive stack: local tools\n');
    setStatus('duplicate', 'Active');
    const meta = fs.readFileSync(file, 'utf8');
    assert.match(meta, /## Status: Active/);
    assert.match(meta, /## Status details\nActive stack/);
  } finally { teardown(base); }
});

test('setStatus Done archives the project to System/Archived (with month files)', () => {
  const base = setup();
  try {
    initProject({ name: 'p1', desc: 'x' });
    fs.writeFileSync(path.join(projectDir('p1'), '2026-06-done.md'), 'old');
    const res = setStatus('p1', 'Done');
    assert.equal(res.status, 'Done');
    assert.ok(res.archived);
    assert.equal(res.archived.monthFiles, 1);
    // gone from Projects/, present in System/Archived/
    assert.ok(!fs.existsSync(projectDir('p1')));
    assert.ok(fs.existsSync(path.join(archivedProjectDir('p1'), 'project.md')));
    // status readable from archived location
    assert.equal(getStatus('p1').status, 'Done');
  } finally { teardown(base); }
});

test('setStatus Active restores an archived project back to Projects/', () => {
  const base = setup();
  try {
    initProject({ name: 'p1', desc: 'x' });
    setStatus('p1', 'Done');
    assert.ok(!fs.existsSync(projectDir('p1')));
    const res = setStatus('p1', 'Active');
    assert.equal(res.status, 'Active');
    assert.ok(res.restored);
    assert.ok(fs.existsSync(projectDir('p1')));
    assert.ok(!fs.existsSync(archivedProjectDir('p1')));
    assert.equal(getStatus('p1').status, 'Active');
  } finally { teardown(base); }
});

test('setStatus Satisfied on a normal project does not move it', () => {
  const base = setup();
  try {
    initProject({ name: 'p1', desc: 'x' });
    const res = setStatus('p1', 'Satisfied');
    assert.equal(res.status, 'Satisfied');
    assert.ok(!res.archived && !res.restored);
    assert.ok(fs.existsSync(projectDir('p1')));
  } finally { teardown(base); }
});

test('setStatus Done for nonexistent project returns error', () => {
  const base = setup();
  try {
    const res = setStatus('nope', 'Done');
    assert.ok(res.error);
    assert.match(res.error, /not found/);
  } finally { teardown(base); }
});

// test/todo.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addTask, completeTask, removeTask, listTasks, ensureTodoFile, listSections } from '../utils/todo.js';
import { projectDir } from '../utils/paths.js';

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-todo-'));
  fs.mkdirSync(path.join(base, 'Projects', 'demo'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('addTask creates todo.md with header + unchecked task', () => {
  const base = setup();
  try {
    const res = addTask('demo', 'Do something');
    assert.equal(res.added, true);
    const p = ensureTodoFile('demo');
    const content = fs.readFileSync(p, 'utf8');
    assert.match(content, /# demo To-Do/);
    assert.match(content, /Managed by workspace CLI/);
    assert.match(content, /- \[ \] Do something/);
  } finally { teardown(base); }
});

test('addTask rejects exact duplicates', () => {
  const base = setup();
  try {
    addTask('demo', 'Task A');
    const res = addTask('demo', 'Task A');
    assert.equal(res.duplicate, true);
    assert.equal(res.added, false);
    assert.equal(listTasks('demo').length, 1);
  } finally { teardown(base); }
});

test('addTask inserts into an existing section without rewriting other sections', () => {
  const base = setup();
  try {
    const p = path.join(projectDir('demo'), 'todo.md');
    fs.writeFileSync(p, '# Demo\n\n## Now\n\n## Later\n\n- [ ] Later task\n');
    const res = addTask('demo', 'Now task', 'Now');
    assert.equal(res.added, true);
    const content = fs.readFileSync(p, 'utf8');
    assert.match(content, /## Now\n- \[ \] Now task\n\n## Later/);
    assert.match(content, /- \[ \] Later task/);
  } finally { teardown(base); }
});

test('addTask creates a missing requested section and adds the task under it', () => {
  const base = setup();
  try {
    const res = addTask('demo', 'Task A', 'Now');
    assert.equal(res.added, true);
    assert.equal(res.sectionCreated, true);
    const content = fs.readFileSync(ensureTodoFile('demo'), 'utf8');
    assert.match(content, /## Now\n\n- \[ \] Task A/);
  } finally { teardown(base); }
});

test('listSections returns ## headings in order', () => {
  const base = setup();
  try {
    const content = '# Demo\n\n## Now\n\n## Later\n\n- [ ] x\n';
    assert.deepEqual(listSections(content), ['Now', 'Later']);
    assert.deepEqual(listSections(''), []);
    assert.deepEqual(listSections('# no subsections\n- [ ] x'), []);
  } finally { teardown(base); }
});

test('completeTask marks found task, preserves header', () => {
  const base = setup();
  try {
    addTask('demo', 'Task A');
    addTask('demo', 'Task B');
    const res = completeTask('demo', 'task a'); // case-insensitive
    assert.equal(res.found, true);
    const tasks = listTasks('demo');
    assert.equal(tasks.find((t) => t.text === 'Task A').checked, true);
    assert.equal(tasks.find((t) => t.text === 'Task B').checked, false);
    const content = fs.readFileSync(ensureTodoFile('demo'), 'utf8');
    assert.match(content, /# demo To-Do/);
  } finally { teardown(base); }
});

test('completeTask not found returns found:false', () => {
  const base = setup();
  try {
    addTask('demo', 'Task A');
    const res = completeTask('demo', 'Nope');
    assert.equal(res.found, false);
  } finally { teardown(base); }
});

test('removeTask removes found task', () => {
  const base = setup();
  try {
    addTask('demo', 'Task A');
    addTask('demo', 'Task B');
    const res = removeTask('demo', 'Task A');
    assert.equal(res.found, true);
    assert.deepEqual(listTasks('demo').map((t) => t.text), ['Task B']);
  } finally { teardown(base); }
});

test('listTasks empty when file missing', () => {
  const base = setup();
  try {
    assert.deepEqual(listTasks('demo'), []);
  } finally { teardown(base); }
});

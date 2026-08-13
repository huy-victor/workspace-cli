// test/bin.test.js — smoke tests for bin/workspace.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'workspace.js');

function run(args, env = {}) {
  return spawnSync(process.execPath, [bin, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

// temp workspace with one project "demo"
function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-bin-'));
  fs.mkdirSync(path.join(base, 'Projects', 'demo'), { recursive: true });
  return base;
}
function teardown(base) {
  fs.rmSync(base, { recursive: true, force: true });
}

test('--help exits 0 and lists commands', () => {
  const r = run(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage: exzcli/);
  assert.match(r.stdout, /todo/);
  assert.match(r.stdout, /done/);
  assert.match(r.stdout, /project/);
  assert.match(r.stdout, /script/);
});

test('--version prints version', () => {
  const r = run(['--version']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /0\.3\.0/);
});

test('--root prints workspace root (exists)', () => {
  const base = setup();
  try {
    const r = run(['--root'], { WORKSPACE_ROOT: base });
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), base);
  } finally { teardown(base); }
});

test('--root with missing root → exit 1', () => {
  const r = run(['--root'], { WORKSPACE_ROOT: 'C:\\does-not-exist' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Workspace root not found/);
});

test('unknown device → exit 1 with clear message', () => {
  const r = run(['todo', 'add', 'x'], { COMPUTERNAME: 'WEIRD-PC' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Cannot detect device/);
});

test('WORKSPACE_DEVICE override allows non-listed machine', () => {
  const base = setup();
  try {
    const r = run(['todo', 'add', 'Task X', '--project', 'demo'], {
      COMPUTERNAME: 'SOMETHING', WORKSPACE_DEVICE: 'VICTORHUYPC', WORKSPACE_ROOT: base,
    });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Added todo/);
  } finally { teardown(base); }
});

test('missing workspace root → exit 1 with clear message', () => {
  const r = run(['todo', 'add', 'x'], { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: 'C:\\does-not-exist' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Workspace root not found/);
});

test('no --project + closed stdin → exit 1 with guided prompt (no hang)', () => {
  const base = setup();
  try {
    // run() passes no input → stdin fd closed → resolveProject throws "No project selected"
    const r = run(['todo', 'list'], { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Choose a project/);
    assert.match(r.stderr, /No project selected/);
  } finally { teardown(base); }
});

test('todo add/list/complete roundtrip', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    let r = run(['todo', 'add', 'Do task', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Added todo/);

    r = run(['todo', 'list', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /\[ \] Do task/);

    r = run(['todo', 'complete', 'Do task', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Completed/);

    r = run(['todo', 'list', '--project', 'demo'], env);
    assert.match(r.stdout, /\[x\] Do task/);
  } finally { teardown(base); }
});

test('done add creates entry + list shows it', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    let r = run(['done', 'add', 'Finished X', '--project', 'demo', '--result', 'all good'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Done entry added/);

    r = run(['done', 'list', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Finished X/);
    assert.match(r.stdout, /all good/);
  } finally { teardown(base); }
});

test('log add/list roundtrip', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    let r = run(['log', 'add', '--done', 'did stuff', '--next', 'do more', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Log entry added/);

    r = run(['log', 'list', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /did stuff/);
    assert.match(r.stdout, /do more/);
  } finally { teardown(base); }
});

test('log add missing required --done exits with error', () => {
  const base = setup();
  try {
    const r = run(['log', 'add', '--next', 'x', '--project', 'demo'],
      { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /--done/);
  } finally { teardown(base); }
});

test('project init creates scaffold', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    const r = run(['project', 'init', '--name', 'new-proj', '--desc', 'd'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Project created/);
    assert.ok(fs.existsSync(path.join(base, 'Projects', 'new-proj', 'todo.md')));
  } finally { teardown(base); }
});

test('project list + status', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    // demo dir exists from setup but has no project.md; init adds it properly
    let r = run(['project', 'init', '--name', 'demo', '--desc', 'd'], env);
    assert.equal(r.status, 1); // already exists (setup created dir) → error
    assert.match(r.stderr, /already exists/);

    r = run(['project', 'list'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /demo/);

    r = run(['project', 'status', '--name', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Unknown/); // no project.md yet

    // write a project.md manually
    fs.writeFileSync(path.join(base, 'Projects', 'demo', 'project.md'), '# demo\n\n## Status: Active\n');
    r = run(['project', 'status', '--name', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Active/);

    r = run(['project', 'status', '--name', 'demo', '--set', 'Satisfied'], env);
    assert.equal(r.status, 0);
    r = run(['project', 'status', '--name', 'demo'], env);
    assert.match(r.stdout, /Satisfied/);
  } finally { teardown(base); }
});

test('archive month moves older files', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    // create an old done file manually
    const proj = path.join(base, 'Projects', 'demo');
    fs.mkdirSync(path.join(proj, 'Archived'), { recursive: true });
    fs.writeFileSync(path.join(proj, '2026-06-done.md'), 'x');
    const r = run(['archive', 'month', '--project', 'demo'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Moved 2026-06-done.md/);
    assert.ok(fs.existsSync(path.join(proj, 'Archived', '2026-06-done.md')));
  } finally { teardown(base); }
});

test('script register moves into System/scripts/<project> + adds metadata', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    const stray = path.join(base, 'Projects', 'demo', 'do.py');
    fs.writeFileSync(stray, 'import os\n');
    const r = run(['script', 'register', stray, '--project', 'demo', '--description', 'does a thing', '--device', 'PC'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Registered/);
    assert.match(r.stdout, /moved/);
    const dest = path.join(base, 'System', 'scripts', 'demo', 'do.py');
    assert.ok(fs.existsSync(dest), 'script must be under System/scripts/demo/');
    const content = fs.readFileSync(dest, 'utf8');
    assert.match(content, /# ---/);
    assert.match(content, /# project: demo/);
    assert.match(content, /# description: does a thing/);
    assert.match(content, /# device: PC/);
  } finally { teardown(base); }
});

test('script list reads registered metadata', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    const stray = path.join(base, 'Projects', 'demo', 'do.py');
    fs.writeFileSync(stray, 'import os\n');
    run(['script', 'register', stray, '--project', 'demo', '--description', 'does a thing'], env);
    const r = run(['script', 'list'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /demo\/do\.py/);
    assert.match(r.stdout, /does a thing/);
  } finally { teardown(base); }
});

test('script scan --fix moves stray .py but leaves .js in place', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    const proj = path.join(base, 'Projects', 'demo');
    fs.writeFileSync(path.join(proj, 'stray.py'), 'print(1)\n');
    fs.writeFileSync(path.join(proj, 'content.js'), '// extension code\n');
    const r = run(['script', 'scan', '--fix'], env);
    assert.equal(r.status, 0);
    // .py moved
    assert.ok(fs.existsSync(path.join(base, 'System', 'scripts', 'demo', 'stray.py')));
    assert.ok(!fs.existsSync(path.join(proj, 'stray.py')));
    // .js untouched
    assert.ok(fs.existsSync(path.join(proj, 'content.js')));
  } finally { teardown(base); }
});

test('script scan ignores node_modules and dot-dirs', () => {
  const base = setup();
  try {
    const env = { COMPUTERNAME: 'VICTORHUYPC', WORKSPACE_ROOT: base };
    const proj = path.join(base, 'Projects', 'demo');
    fs.mkdirSync(path.join(proj, 'node_modules', '.bin'), { recursive: true });
    fs.mkdirSync(path.join(proj, '.opencode'), { recursive: true });
    fs.writeFileSync(path.join(proj, 'node_modules', '.bin', 'tool.cmd'), '@echo off\n');
    fs.writeFileSync(path.join(proj, '.opencode', 'state.ps1'), 'x\n');
    const r = run(['script', 'scan'], env);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /No stray scripts found/);
  } finally { teardown(base); }
});



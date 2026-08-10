// test/lessons.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addLesson, readLessons, slugifyTitle } from '../utils/lessons.js';
import { lessonPath, lessonsDir } from '../utils/paths.js';

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wcli-lesson-'));
  fs.mkdirSync(path.join(base, 'Lessons'), { recursive: true });
  process.env.WORKSPACE_ROOT = base;
  return base;
}
function teardown(base) {
  delete process.env.WORKSPACE_ROOT;
  fs.rmSync(base, { recursive: true, force: true });
}

test('slugifyTitle converts to kebab-case', () => {
  assert.equal(slugifyTitle('Browser Chrome CDP'), 'browser-chrome-cdp');
  assert.equal(slugifyTitle('  Foo  Bar  Baz '), 'foo-bar-baz');
  assert.equal(slugifyTitle('Trailing---Dashes--'), 'trailing-dashes');
  assert.equal(slugifyTitle('Port 4096'), 'port-4096');
  assert.throws(() => slugifyTitle('!!!'), /letter or digit/);
});

test('addLesson creates a valid template file with provided sections', () => {
  const base = setup();
  try {
    const res = addLesson({
      title: 'Browser Chrome CDP',
      tags: 'chrome, cdp, browser',
      context: 'Reusing running Chrome',
      symptom: 'remote-debugging-port dropped',
      wrongAssumption: 'Chrome accepts the flag',
      rootCause: 'single-instance security',
      fix: 'use separate AI profile',
      verification: 'CDP worked',
      prevention: 'never reuse daily Chrome',
      debugChecklist: ['check 9999', 'check profile'],
      relatedFiles: ['Projects/foo/bar.md'],
    });
    assert.equal(res.created, true);
    assert.equal(res.slug, 'browser-chrome-cdp');
    const content = fs.readFileSync(lessonPath('browser-chrome-cdp'), 'utf8');
    assert.match(content, /^# Browser Chrome CDP$/m);
    assert.match(content, /^## Tags$/m);
    assert.match(content, /^chrome, cdp, browser$/m);
    assert.match(content, /^## Context$/m);
    assert.match(content, /^## Wrong Assumption$/m);
    assert.match(content, /^## Root Cause$/m);
    assert.match(content, /^## Fix$/m);
    assert.match(content, /^## Verification$/m);
    assert.match(content, /^## Prevention$/m);
    assert.match(content, /^## Debug Checklist$/m);
    assert.match(content, /^- check 9999$/m);
    assert.match(content, /^## Related Files$/m);
    assert.match(content, /^- Projects\/foo\/bar\.md$/m);
  } finally { teardown(base); }
});

test('addLesson omits empty sections', () => {
  const base = setup();
  try {
    const res = addLesson({ title: 'Minimal Lesson', context: 'only context' });
    assert.equal(res.created, true);
    const content = fs.readFileSync(lessonPath('minimal-lesson'), 'utf8');
    assert.doesNotMatch(content, /^## Symptom$/m);
    assert.doesNotMatch(content, /^## Root Cause$/m);
    assert.doesNotMatch(content, /^## Debug Checklist$/m);
    assert.match(content, /^## Context$/m);
  } finally { teardown(base); }
});

test('addLesson rejects duplicate slug', () => {
  const base = setup();
  try {
    assert.equal(addLesson({ title: 'Dup Lesson' }).created, true);
    const res = addLesson({ title: 'Dup Lesson' });
    assert.equal(res.created, false);
    assert.match(res.reason, /already exists/);
    // also different case → same slug
    assert.equal(addLesson({ title: 'dup lesson' }).created, false);
  } finally { teardown(base); }
});

test('addLesson rejects missing title', () => {
  const base = setup();
  try {
    const res = addLesson({});
    assert.equal(res.created, false);
    assert.match(res.reason, /title is required/);
  } finally { teardown(base); }
});

test('readLessons lists lessons with title + tags, excludes instruction.md', () => {
  const base = setup();
  try {
    addLesson({ title: 'Beta Lesson', tags: 'b' });
    addLesson({ title: 'Alpha Lesson', context: 'c' });
    fs.writeFileSync(path.join(lessonsDir(), 'instruction.md'), '# Instructions\n');
    const items = readLessons();
    assert.deepEqual(items.map((i) => i.slug), ['alpha-lesson', 'beta-lesson']);
    assert.equal(items[0].title, 'Alpha Lesson');
    assert.equal(items[1].tags, 'b');
    assert.ok(!items.some((i) => i.slug === 'instruction'));
  } finally { teardown(base); }
});

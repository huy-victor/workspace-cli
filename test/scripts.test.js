// test/scripts.test.js — unit tests for utils/scripts.js (metadata + 5 insertion pitfalls)
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMetadata, parseMetadata, insertMetadata, isScriptPath, addMetadataToFile } from '../utils/scripts.js';

const FIELDS = { project: 'demo', description: 'Does a thing', device: 'PC' };

test('renderMetadata comments each line and skips empty fields', () => {
  const out = renderMetadata('#', { project: 'demo', description: 'd', device: '', run: '', depends: '' });
  const lines = out.split('\n');
  assert.equal(lines[0], '# ---');
  assert.equal(lines[1], '# project: demo');
  assert.equal(lines[2], '# description: d');
  assert.equal(lines[3], '# ---');
  assert.equal(lines.length, 4); // empty fields omitted
});

test('parseMetadata roundtrips fields', () => {
  const content = renderMetadata('#', FIELDS);
  const { fields, hasBlock } = parseMetadata(content, '#');
  assert.equal(hasBlock, true);
  assert.equal(fields.project, 'demo');
  assert.equal(fields.description, 'Does a thing');
  assert.equal(fields.device, 'PC');
});

test('parseMetadata returns hasBlock:false without a block', () => {
  const { fields, hasBlock } = parseMetadata('import os\n', '#');
  assert.equal(hasBlock, false);
  assert.deepEqual(fields, {});
});

test('python: insert after shebang and coding header', () => {
  const src = '#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\nimport os\n';
  const out = insertMetadata(src, '#', FIELDS, 'py');
  assert.ok(out.startsWith('#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\n# ---\n# project: demo'));
  assert.ok(out.endsWith('\nimport os\n'));
});

test('python: coding header stays within first two lines when no shebang', () => {
  const src = '# -*- coding: utf-8 -*-\nimport os\n';
  const out = insertMetadata(src, '#', FIELDS, 'py');
  assert.ok(out.startsWith('# -*- coding: utf-8 -*-\n# ---\n# project: demo'));
});

test('shell: insert after shebang', () => {
  const src = '#!/system/bin/sh\nexport HOME=/data\n';
  const out = insertMetadata(src, '#', FIELDS, 'shebang');
  assert.ok(out.startsWith('#!/system/bin/sh\n# ---\n# project: demo'));
});

test('powershell: preserves BOM at position 0, block after it', () => {
  const src = '\ufeffparam(\n  [string]$X\n)\n';
  const out = insertMetadata(src, '#', FIELDS, 'ps1');
  assert.equal(out.charCodeAt(0), 0xfeff); // BOM still first
  assert.ok(out.startsWith('\ufeff# ---\n# project: demo'));
});

test('batch: uses REM comments', () => {
  const src = '@echo off\nrun_claimer\n';
  const out = insertMetadata(src, 'REM', FIELDS, 'top');
  assert.ok(out.startsWith('REM ---\nREM project: demo\nREM description: Does a thing\nREM device: PC\nREM ---\n@echo off'));
});

test('insertMetadata replaces an existing block instead of duplicating', () => {
  const src = renderMetadata('#', { project: 'old' }) + '\nimport os\n';
  const out = insertMetadata(src, '#', FIELDS, 'top');
  assert.equal((out.match(/# ---/g) || []).length, 2); // open + close only
  assert.ok(out.includes('# project: demo'));
  assert.ok(!out.includes('# project: old'));
});

test('insertMetadata preserves CRLF line endings', () => {
  const src = '@echo off\r\ndo thing\r\n';
  const out = insertMetadata(src, 'REM', FIELDS, 'top');
  assert.ok(out.includes('\r\n'));
  assert.ok(!/[^\r]\n/.test(out.replace(/\r\n/g, ''))); // no bare LF added
});

test('isScriptPath allowlist', () => {
  assert.equal(isScriptPath('a.py'), true);
  assert.equal(isScriptPath('b.ps1'), true);
  assert.equal(isScriptPath('c.bat'), true);
  assert.equal(isScriptPath('d.cmd'), true);
  assert.equal(isScriptPath('e.sh'), true);
  assert.equal(isScriptPath('f.js'), true);
  assert.equal(isScriptPath('g.md'), false);
  assert.equal(isScriptPath('h.url'), false);
  assert.equal(isScriptPath('i.html'), false);
});

test('addMetadataToFile rejects unsupported extension', () => {
  assert.equal(addMetadataToFile('x.txt', FIELDS).written, false);
});

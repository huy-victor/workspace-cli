// utils/done.js — <YYYY-MM>-done.md operations
// Format: "# Done" + "## [YYYY-MM-DD HH:MM]" + "- [x] Task" + optional Goal/Result/Verification

import fs from 'node:fs';
import path from 'node:path';
import { monthFileInRoot, archivedDir, autoArchive } from './paths.js';
import { doneTemplate, doneEntry } from './templates.js';
import { readFile, ensureFile, ensureDatedHeadingAndAppend } from './files.js';
import { currentMonth, timestamp } from './date.js';
import { listTasks, completeTask } from './todo.js';

// Ensure this month's done file exists (lazy auto-archive older months first).
export function ensureDoneFile(projectName) {
  const month = currentMonth();
  autoArchive(projectName, 'done', month);
  const p = monthFileInRoot(projectName, 'done', month);
  ensureFile(p, doneTemplate());
  return p;
}

// Add a done entry for a task.
// opts: { task, goal, result, verification, fromTodo }
// Returns { added, task, heading }
export function addDone(projectName, opts) {
  if (opts.fromTodo) {
    const res = completeTask(projectName, opts.task);
    if (!res.found) {
      return { added: false, notInTodo: true, task: opts.task };
    }
  }
  const p = ensureDoneFile(projectName);
  const heading = timestamp();
  const entry = doneEntry(opts.task, {
    goal: opts.goal,
    result: opts.result,
    verification: opts.verification,
  });
  ensureDatedHeadingAndAppend(p, heading, entry.split('\n'));
  return { added: true, task: opts.task, heading };
}

// List done entries for a month. Returns array of { heading, task, goal, result, verification }.
// If file doesn't exist → [].
export function listDone(projectName, month = currentMonth()) {
  const p = monthFileInRoot(projectName, 'done', month);
  if (!fs.existsSync(p)) return [];
  const content = readFile(p) || '';
  return parseDone(content);
}

export function parseDone(content) {
  const entries = [];
  let current = null;
  for (const line of content.split('\n')) {
    const h = line.match(/^## \[([^\]]+)\]\s*$/);
    if (h) {
      current = { heading: h[1], task: '', goal: '', result: '', verification: '' };
      entries.push(current);
      continue;
    }
    if (!current) continue;
    const t = line.match(/^- \[x\] (.+)$/);
    if (t) { current.task = t[1]; continue; }
    const g = line.match(/^  - \*\*Goal:\*\* (.+)$/);
    if (g) { current.goal = g[1]; continue; }
    const r = line.match(/^  - \*\*Final result:\*\* (.+)$/);
    if (r) { current.result = r[1]; continue; }
    const v = line.match(/^  - \*\*Verification:\*\* (.+)$/);
    if (v) { current.verification = v[1]; continue; }
  }
  return entries;
}

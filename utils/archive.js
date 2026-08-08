// utils/archive.js — Lazy auto-archive + manual fallback
// Auto: every write to a month file (done/log) first archives older month files
// (autoArchive in paths.js). Manual: `archive month` moves a given month's files.

import fs from 'node:fs';
import path from 'node:path';
import {
  projectDir, projectExists, archivedDir, monthFileName, listProjects,
} from './paths.js';
import { currentMonth, isValidMonth } from './date.js';

export { autoArchive } from './paths.js';

// Manually archive month files for a project.
// archiveMonth(projectName, month) — month default: all older than current month.
// Returns { archived: [{from, to}], month } or { error }.
export function archiveMonth(projectName, month) {
  if (!projectExists(projectName)) {
    return { error: `Project not found: ${projectName}.` };
  }
  if (month && !isValidMonth(month)) {
    return { error: `Invalid month "${month}". Use YYYY-MM format, e.g. 2026-07.` };
  }
  const dir = projectDir(projectName);
  const archived = archivedDir(projectName);
  const moved = [];
  const prefixes = ['done', 'work-log'];
  for (const prefix of prefixes) {
    const re = new RegExp(`^(\\d{4}-\\d{2})-${prefix}\\.md$`);
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(re);
      if (!m) continue;
      const fileMonth = m[1];
      // archive this month specifically, or all older than current if month omitted
      if (month && fileMonth !== month) continue;
      if (!month && fileMonth >= currentMonth()) continue;
      const from = path.join(dir, f);
      const to = path.join(archived, f);
      if (fs.existsSync(to)) continue; // idempotent: don't clobber existing archive
      fs.mkdirSync(archived, { recursive: true });
      fs.renameSync(from, to);
      moved.push({ from, to });
    }
  }
  return { archived: moved, month: month || 'all-older' };
}

// Archive month files for ALL projects. Returns per-project results.
// archiveAll() — each project's older-than-current month files move to Archived/.
// Returns { results: [{ project, archived: [...] }] }
export function archiveAll() {
  const results = [];
  for (const name of listProjects()) {
    const res = archiveMonth(name);
    results.push({ project: name, archived: res.archived });
  }
  return { results };
}

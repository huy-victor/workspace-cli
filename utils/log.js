// utils/log.js — <YYYY-MM>-work-log.md operations
// Format: header + "## [YYYY-MM-DD HH:MM]" + "- **Device:**" + Done/Next/Notes
// Date + Device auto; no title — Done text is the content.

import fs from 'node:fs';
import path from 'node:path';
import { monthFileInRoot, autoArchive } from './paths.js';
import { worklogTemplate, worklogEntry } from './templates.js';
import { readFile, ensureFile, ensureDatedHeadingAndAppend } from './files.js';
import { currentMonth, timestamp } from './date.js';
import { device } from './device.js';

// Ensure this month's work-log exists (lazy auto-archive older months first).
export function ensureLogFile(projectName) {
  const month = currentMonth();
  autoArchive(projectName, 'work-log', month);
  const p = monthFileInRoot(projectName, 'work-log', month);
  ensureFile(p, worklogTemplate(projectName));
  return p;
}

// Add a work-log entry.
// opts: { done, next, notes }
// Returns { added, heading }
export function addLog(projectName, opts) {
  const p = ensureLogFile(projectName);
  const heading = timestamp();
  const entry = worklogEntry({
    deviceName: device(),
    done: opts.done,
    next: opts.next,
    notes: opts.notes,
  });
  ensureDatedHeadingAndAppend(p, heading, entry.split('\n'));
  return { added: true, heading };
}

// List work-log entries for a month. Returns array of { heading, device, done, next, notes }.
export function listLog(projectName, month = currentMonth()) {
  const p = monthFileInRoot(projectName, 'work-log', month);
  if (!fs.existsSync(p)) return [];
  return parseLog(readFile(p) || '');
}

export function parseLog(content) {
  const entries = [];
  let current = null;
  for (const line of content.split('\n')) {
    const h = line.match(/^## \[([^\]]+)\]\s*$/);
    if (h) {
      current = { heading: h[1], device: '', done: '', next: '', notes: '' };
      entries.push(current);
      continue;
    }
    if (!current) continue;
    const d = line.match(/^- \*\*Device:\*\* (.+)$/);
    if (d) { current.device = d[1]; continue; }
    const dn = line.match(/^  - \*\*Done:\*\* (.+)$/);
    if (dn) { current.done = dn[1]; continue; }
    const nx = line.match(/^  - \*\*Next:\*\* (.+)$/);
    if (nx) { current.next = nx[1]; continue; }
    const nt = line.match(/^  - \*\*Notes:\*\* (.+)$/);
    if (nt) { current.notes = nt[1]; continue; }
  }
  return entries;
}

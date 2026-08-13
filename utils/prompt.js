// utils/prompt.js — Guided project selection
// Design: CLI never auto-detects project from CWD. If --project missing,
// list available projects and ask the AI to pick by number (guided form).
// Works both interactively (TTY) and via piped stdin (e.g. `echo 2 | workspace ...`).

import fs from 'node:fs';
import { listProjects, projectExists, findProject, listArchivedProjects } from './paths.js';

// Resolve project name: explicit --project wins; else guided prompt.
// allowArchived: also match projects living in System/Archived/ (e.g. for `status --set`).
// Returns { name } or throws Error with guidance message (exit 1 upstream).
export function resolveProject(explicitName, allowArchived = false) {
  if (explicitName) {
    if (allowArchived) {
      if (!findProject(explicitName)) {
        throw new Error(`Project not found: ${explicitName}. Run 'exzcli project init --name <kebab>' to create it.`);
      }
    } else if (!projectExists(explicitName)) {
      throw new Error(`Project not found: ${explicitName}. Run 'exzcli project init --name <kebab>' to create it.`);
    }
    return { name: explicitName };
  }

  const projects = listProjects();
  const archived = allowArchived ? listArchivedProjects() : [];
  if (projects.length === 0 && archived.length === 0) {
    throw new Error('No projects found under Projects/. Run \'exzcli project init --name <kebab>\' first.');
  }

  // Guided list: active first, then archived (only when allowed).
  console.error('\nChoose a project (enter number):');
  const all = [...projects, ...archived];
  all.forEach((p, i) => console.error(`  ${i + 1}) ${p}${i >= projects.length ? ' (archived)' : ''}`));
  console.error('');

  const choice = readStdinLine();
  if (choice === null || choice.trim() === '') {
    throw new Error(`No project selected. Rerun with --project <name>, e.g. --project ${projects[0] || archived[0]}.`);
  }
  const idx = Number.parseInt(choice.trim(), 10);
  if (!Number.isInteger(idx) || idx < 1 || idx > all.length) {
    throw new Error(`Invalid choice "${choice.trim()}". Pick a number 1-${all.length}, or rerun with --project <name>.`);
  }
  return { name: all[idx - 1] };
}

// Read one line from stdin synchronously. Returns null on EOF/no input.
function readStdinLine() {
  try {
    const buf = Buffer.alloc(65536);
    const bytes = fs.readSync(0, buf, 0, buf.length, null);
    if (bytes <= 0) return null;
    const line = buf.toString('utf8', 0, bytes).split(/\r?\n/)[0];
    return line.trim();
  } catch {
    return null; // stdin closed / not readable
  }
}

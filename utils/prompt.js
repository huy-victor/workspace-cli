// utils/prompt.js — Guided project selection
// Design: CLI never auto-detects project from CWD. If --project missing,
// list available projects and ask the AI to pick by number (guided form).
// Works both interactively (TTY) and via piped stdin (e.g. `echo 2 | workspace ...`).

import fs from 'node:fs';
import { listProjects, projectExists } from './paths.js';

// Resolve project name: explicit --project wins; else guided prompt.
// Returns { name } or throws Error with guidance message (exit 1 upstream).
export function resolveProject(explicitName) {
  if (explicitName) {
    if (!projectExists(explicitName)) {
      throw new Error(`Project not found: ${explicitName}. Run 'workspace project init --name <kebab>' to create it.`);
    }
    return { name: explicitName };
  }

  const projects = listProjects();
  if (projects.length === 0) {
    throw new Error('No projects found under Projects/. Run \'workspace project init --name <kebab>\' first.');
  }

  // Guided list
  console.error('\nChoose a project (enter number):');
  projects.forEach((p, i) => console.error(`  ${i + 1}) ${p}`));
  console.error('');

  const choice = readStdinLine();
  if (choice === null || choice.trim() === '') {
    throw new Error(`No project selected. Rerun with --project <name>, e.g. --project ${projects[0]}.`);
  }
  const idx = Number.parseInt(choice.trim(), 10);
  if (!Number.isInteger(idx) || idx < 1 || idx > projects.length) {
    throw new Error(`Invalid choice "${choice.trim()}". Pick a number 1-${projects.length}, or rerun with --project <name>.`);
  }
  return { name: projects[idx - 1] };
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

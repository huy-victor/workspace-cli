// utils/archiveProject.js — Move whole projects between Projects/ and System/Archived/
// Archive (status=Done): auto-archive old month files first, then move the folder.
// Restore (status=Active/Satisfied): move the folder back to Projects/.

import fs from 'node:fs';
import path from 'node:path';
import {
  projectDir, projectExists, archivedProjectDir, systemArchivedDir,
  autoArchive,
} from './paths.js';
import { currentMonth } from './date.js';

// Move a folder from src to dest, compatible with pCloud virtual drives (P:).
// fs.renameSync throws EPERM on pCloud (Node uses MoveFileEx in a way pCloud
// rejects), while copy+delete works. Strategy: try rename first; on any
// filesystem error (EPERM/EXDEV/ENOTEMPTY), fall back to recursive copy then
// delete the source — but only after the copy fully succeeded, so nothing is
// lost on failure.
function moveFolder(src, dest) {
  try {
    fs.renameSync(src, dest);
    return null; // success
  } catch (err) {
    if (!['EPERM', 'EXDEV', 'ENOTEMPTY', 'EACCES', 'EBUSY'].includes(err.code)) {
      throw err; // unexpected error — do NOT fall back (could be a real problem)
    }
  }
  // Fallback: recursive copy, then remove source only if dest is fully there.
  fs.cpSync(src, dest, { recursive: true });
  if (!fs.existsSync(dest)) {
    throw new Error(`Copy to ${dest} did not complete; source left intact.`);
  }
  fs.rmSync(src, { recursive: true, force: true });
  return null;
}

// Archive a project: archive old month files, then move folder Projects/<name> → System/Archived/<name>.
// Returns { archived: true, name, from, to, monthFiles } or { error }.
export function archiveProject(name) {
  if (!projectExists(name)) {
    return { error: `Project not found in Projects/: ${name}.` };
  }
  const meta = path.join(projectDir(name), 'project.md');
  if (!fs.existsSync(meta)) {
    return { error: `No project.md for ${name}. Run 'exzcli project init --name ${name}' first.` };
  }
  const dest = archivedProjectDir(name);
  if (fs.existsSync(dest)) {
    return { error: `System/Archived/${name} already exists. Resolve it before archiving ${name} again.` };
  }

  // Step 1: move old month files (done + work-log) into the project's own Archived/.
  const doneMoved = autoArchive(name, 'done', currentMonth());
  const workMoved = autoArchive(name, 'work-log', currentMonth());

  // Step 2: move the whole folder (rename first, copy+delete fallback for pCloud).
  fs.mkdirSync(systemArchivedDir(), { recursive: true });
  moveFolder(projectDir(name), dest);
  return { archived: true, name, from: projectDir(name), to: dest, monthFiles: doneMoved.length + workMoved.length };
}

// Restore a project: move folder System/Archived/<name> → Projects/<name>.
// Returns { restored: true, name, from, to } or { error }.
export function restoreProject(name) {
  const src = archivedProjectDir(name);
  if (!fs.existsSync(src)) {
    return { error: `Project not found in System/Archived/: ${name}.` };
  }
  const dest = projectDir(name);
  if (fs.existsSync(dest)) {
    return { error: `Projects/${name} already exists. Resolve it before restoring ${name}.` };
  }
  moveFolder(src, dest);
  return { restored: true, name, from: src, to: dest };
}
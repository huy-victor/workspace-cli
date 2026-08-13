// utils/project.js — project.md operations
// Format: # Name / ## Status / ## Requirements / ## Description
// + scaffold structure: todo.md, Archived/, artifacts/

import fs from 'node:fs';
import path from 'node:path';
import {
  projectsDir, projectDir, listProjects, projectExists, findProject, archivedProjectDir,
  isValidProjectName, projectMetaPath, todoPath, archivedDir,
} from './paths.js';
import { todoTemplate } from './templates.js';
import { ensureFile } from './files.js';
import { archiveProject, restoreProject } from './archiveProject.js';

// Scaffold a new project folder.
// opts: { name, desc }
// Returns { created, name } or { created:false, reason } if exists/invalid.
export function initProject(opts) {
  const name = opts.name;
  if (!isValidProjectName(name)) {
    return { created: false, reason: `Invalid project name "${name}". Use kebab-case (lowercase, digits, single hyphens).` };
  }
  if (projectExists(name)) {
    return { created: false, reason: `Project "${name}" already exists.` };
  }
  const dir = projectDir(name);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(archivedDir(name), { recursive: true });
  fs.mkdirSync(path.join(dir, 'artifacts'), { recursive: true });
  // project.md
  const desc = opts.desc || '';
  const meta = `# ${name}\n\n## Status: Active\n\n## Requirements\n\n## Description\n${desc}\n`;
  fs.writeFileSync(projectMetaPath(name), meta);
  // todo.md
  ensureFile(todoPath(name), todoTemplate(name));
  return { created: true, name };
}

// List projects. Returns array of names (re-export from paths for CLI).
export function listAllProjects() {
  return listProjects();
}

// Read project status from wherever the project lives (Projects/ or System/Archived/).
// Returns { name, status } or null if missing.
export function getStatus(name) {
  const location = findProject(name);
  if (!location) return null;
  const metaDir = location === 'Archived' ? archivedProjectDir(name) : projectDir(name);
  const p = path.join(metaDir, 'project.md');
  if (!fs.existsSync(p)) return { name, status: 'Unknown' };
  const meta = fs.readFileSync(p, 'utf8');
  const canonical = meta.match(/^## Status:\s*(Active|Satisfied|Done)\s*$/m);
  if (canonical) return { name, status: canonical[1] };
  // Legacy profiles used a heading followed by the value on the next line.
  const legacy = meta.match(/^## Status\s*\r?\n\s*(?:\*\*)?(Active|Satisfied|Done)(?:\*\*)?/m);
  return { name, status: legacy ? legacy[1] : 'Unknown' };
}

// Set project status. status ∈ {Active, Satisfied, Done}
// Side effects:
//  - Done      → auto-archive old month files, then move folder to System/Archived/ (archiveProject).
//  - Active/Satisfied → if project lives in System/Archived/, move it back to Projects/ (restoreProject)
//                BEFORE writing status (avoid state mismatch: folder archived but status active).
// Returns { name, status, archived? | restored?, error? }.
export function setStatus(name, status) {
  if (!['Active', 'Satisfied', 'Done'].includes(status)) {
    return { error: `Invalid status "${status}". Use Active | Satisfied | Done.` };
  }
  const location = findProject(name);
  if (!location) {
    return { error: `Project not found: ${name}.` };
  }
  // project.md path depends on where the project currently lives.
  const metaDir = location === 'Archived' ? archivedProjectDir(name) : projectDir(name);
  const p = path.join(metaDir, 'project.md');
  if (!fs.existsSync(p)) return { error: `No project.md for ${name}. Run 'workspace project init' first.` };
  const meta = fs.readFileSync(p, 'utf8');
  let updated = meta;
  if (/^## Status:/m.test(meta)) {
    updated = meta.replace(/^## Status:.*$/m, `## Status: ${status}`);
    // A previous CLI version could add a canonical field beside a legacy one.
    // Preserve any legacy notes under a distinct heading while removing ambiguity.
    updated = updated.replace(/^## Status\s*$/gm, '## Status details');
  } else if (/^## Status\s*$/m.test(meta)) {
    updated = meta.replace(
      /^## Status\s*\r?\n\s*(?:\*\*)?(Active|Satisfied|Done)(?:\*\*)?([^\r\n]*)(?:\r?\n|$)/m,
      (_match, _oldStatus, suffix) => `## Status: ${status}\n${suffix.trim().replace(/^—\s*/, '')}${suffix.trim() ? '\n' : ''}`,
    );
    if (updated === meta) {
      // Keep a non-standard legacy Status section as notes, then add the field.
      updated = meta.replace(/^## Status\s*$/m, `## Status: ${status}\n\n## Status details`);
    }
  } else {
    // no Status line — append it after the title; accept UTF-8 BOM on legacy files.
    updated = meta.replace(/^(\uFEFF?# .+)$/m, `$1\n\n## Status: ${status}`);
    if (updated === meta) return { error: `Cannot add Status to ${name}/project.md (no # title).` };
  }

  // Status is Done: write it, then archive (move to System/Archived/).
  if (status === 'Done') {
    fs.writeFileSync(p, updated);
    const moved = archiveProject(name);
    if (moved.error) {
      return { name, status, error: `Status set to Done but archive failed: ${moved.error}` };
    }
    return { name, status, archived: moved };
  }

  // Active/Satisfied: if the project is archived, restore it to Projects/ first,
  // then write status into the restored project.md.
  if (location === 'Archived') {
    const moved = restoreProject(name);
    if (moved.error) {
      return { error: `Project is archived (System/Archived/${name}) but restore failed: ${moved.error}` };
    }
    fs.writeFileSync(path.join(projectDir(name), 'project.md'), updated);
    return { name, status, restored: moved };
  }

  fs.writeFileSync(p, updated);
  return { name, status };
}

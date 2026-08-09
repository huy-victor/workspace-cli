// utils/project.js — project.md operations
// Format: # Name / ## Status / ## Requirements / ## Description
// + scaffold structure: todo.md, Archived/, artifacts/

import fs from 'node:fs';
import path from 'node:path';
import {
  projectsDir, projectDir, listProjects, projectExists,
  isValidProjectName, projectMetaPath, todoPath, archivedDir,
} from './paths.js';
import { todoTemplate } from './templates.js';
import { ensureFile } from './files.js';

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

// Read project status. Returns { name, status } or null if missing.
export function getStatus(name) {
  if (!projectExists(name)) return null;
  const p = projectMetaPath(name);
  if (!fs.existsSync(p)) return { name, status: 'Unknown' };
  const meta = fs.readFileSync(p, 'utf8');
  const canonical = meta.match(/^## Status:\s*(Active|Satisfied|Done)\s*$/m);
  if (canonical) return { name, status: canonical[1] };
  // Legacy profiles used a heading followed by the value on the next line.
  const legacy = meta.match(/^## Status\s*\r?\n\s*(?:\*\*)?(Active|Satisfied|Done)(?:\*\*)?/m);
  return { name, status: legacy ? legacy[1] : 'Unknown' };
}

// Set project status. status ∈ {Active, Satisfied, Done}
// Returns { name, status } or { error }.
export function setStatus(name, status) {
  if (!['Active', 'Satisfied', 'Done'].includes(status)) {
    return { error: `Invalid status "${status}". Use Active | Satisfied | Done.` };
  }
  if (!projectExists(name)) return { error: `Project not found: ${name}.` };
  const p = projectMetaPath(name);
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
  fs.writeFileSync(p, updated);
  return { name, status };
}

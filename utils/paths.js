// utils/paths.js — Workspace root + project path resolution
// Design: no CWD auto-detect. `--project` if given, else guided list.
// Workspace root: WORKSPACE_ROOT env, fallback P:\Experiment-Zone

import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_WORKSPACE_ROOT = 'P:\\Experiment-Zone';

export function workspaceRoot() {
  return process.env.WORKSPACE_ROOT || DEFAULT_WORKSPACE_ROOT;
}

// Validate the workspace root exists so writes don't throw raw ENOENT.
// Returns error string or null.
export function checkWorkspaceRoot() {
  if (!fs.existsSync(workspaceRoot())) {
    return `Workspace root not found: ${workspaceRoot()} (set WORKSPACE_ROOT or fix the default)`;
  }
  return null;
}

export function projectsDir() {
  return path.join(workspaceRoot(), 'Projects');
}

// Single home for ALL runnable scripts (per System/README.md Conventions).
export function scriptsDir() {
  return path.join(workspaceRoot(), 'System', 'scripts');
}

// Per-service subfolder under System/scripts/ (multi-file stacks).
export function serviceScriptsDir(name) {
  return path.join(scriptsDir(), name);
}

export function lessonsDir() {
  return path.join(workspaceRoot(), 'Lessons');
}

// Lesson file path by kebab-case slug (no .md suffix)
export function lessonPath(slug) {
  return path.join(lessonsDir(), `${slug}.md`);
}

export function projectDir(name) {
  return path.join(projectsDir(), name);
}

// List project folder names directly under Projects/. Only dirs.
export function listProjects() {
  const dir = projectsDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

export function projectExists(name) {
  return fs.existsSync(projectDir(name));
}

// List lesson .md files in Lessons/ (excludes instruction.md). Returns slugs.
export function listLessons() {
  const dir = lessonsDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'instruction.md')
    .map((f) => f.replace(/\.md$/, ''))
    .sort();
}

// Name must be kebab-case: lowercase letters, digits, single hyphens between.
export function isValidProjectName(name) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name);
}

// Project-level files
export function todoPath(name) {
  return path.join(projectDir(name), 'todo.md');
}

export function projectMetaPath(name) {
  return path.join(projectDir(name), 'project.md');
}

// Month files live at project root; archived under Archived/
export function monthFileName(prefix, month) {
  return `${month}-${prefix}.md`; // e.g. 2026-07-done.md
}

export function monthFileInRoot(name, prefix, month) {
  return path.join(projectDir(name), monthFileName(prefix, month));
}

export function archivedDir(name) {
  return path.join(projectDir(name), 'Archived');
}

// Done projects live under System/Archived/<name> (per EZ convention).
export function systemArchivedDir() {
  return path.join(workspaceRoot(), 'System', 'Archived');
}

export function archivedProjectDir(name) {
  return path.join(systemArchivedDir(), name);
}

// List archived project folder names directly under System/Archived/. Only dirs.
export function listArchivedProjects() {
  const dir = systemArchivedDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

// Project location: 'Projects' (active), 'Archived' (System/Archived), or null.
export function findProject(name) {
  if (projectExists(name)) return 'Projects';
  if (fs.existsSync(archivedProjectDir(name))) return 'Archived';
  return null;
}

// True if project exists in either Projects/ or System/Archived/.
export function projectExistsAnywhere(name) {
  return findProject(name) !== null;
}

export function monthFileArchived(name, prefix, month) {
  return path.join(archivedDir(name), monthFileName(prefix, month));
}

// Move month files older than current month into Archived/ (lazy auto-archive).
// Returns list of moved {from, to}.
export function autoArchive(projectName, prefix, currentMonth) {
  const dir = projectDir(projectName);
  if (!fs.existsSync(dir)) return [];
  const archived = archivedDir(projectName);
  fs.mkdirSync(archived, { recursive: true });
  const moved = [];
  const re = new RegExp(`^(\\d{4}-\\d{2})-${escapeRe(prefix)}\\.md$`);
  for (const f of fs.readdirSync(dir)) {
    const m = f.match(re);
    if (!m) continue;
    if (m[1] >= currentMonth) continue; // same or future month: leave
    const from = path.join(dir, f);
    const to = path.join(archived, f);
    if (fs.existsSync(to)) continue; // idempotent: don't clobber existing archive
    fs.renameSync(from, to);
    moved.push({ from, to });
  }
  return moved;
}

// Escape regex special chars for safe interpolation
function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

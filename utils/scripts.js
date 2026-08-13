// utils/scripts.js — runnable-script registry + embedded metadata
// Every runnable script lives under System/scripts/<service>/ and carries a
// comment-delimited metadata block at the very top. The CLI owns the comment
// style and insertion point (they vary by file type), so agents never
// hand-edit this block.
//
// Metadata block format (flat `key: value`, no nesting — parseable without a
// YAML library). Example for a `.ps1`:
//
//   # ---
//   # project: vcb-spend-tracker
//   # description: Fix Telegram parse_mode
//   # device: PC
//   # ---

import fs from 'node:fs';
import path from 'node:path';
import { scriptsDir, serviceScriptsDir, projectsDir, systemArchivedDir, isValidProjectName } from './paths.js';

// Comment style + insertion mode per file extension.
//   comment: prefix applied to every metadata line.
//   mode:    how/where to insert the block (see insertionOffset below).
const SPECS = {
  '.py':  { comment: '#',   mode: 'py' },
  '.ps1': { comment: '#',   mode: 'ps1' },
  '.sh':  { comment: '#',   mode: 'shebang' },
  '.bat': { comment: 'REM', mode: 'top' },
  '.cmd': { comment: 'REM', mode: 'top' },
  '.js':  { comment: '//',  mode: 'top' },
};

// Extensions the register/scan commands treat as runnable scripts.
export const SCRIPT_EXTENSIONS = Object.keys(SPECS);

// Ordered metadata fields. `project` is required; the rest optional.
const META_KEYS = ['project', 'description', 'device', 'run', 'depends'];

export function isScriptPath(filePath) {
  return Object.prototype.hasOwnProperty.call(SPECS, path.extname(filePath).toLowerCase());
}

// ---- render / parse ----

export function renderMetadata(comment, fields) {
  const lines = [`${comment} ---`];
  for (const key of META_KEYS) {
    const v = fields[key];
    if (v && String(v).trim() !== '') lines.push(`${comment} ${key}: ${String(v).trim()}`);
  }
  lines.push(`${comment} ---`);
  return lines.join('\n');
}

// Extract fields from an existing block. Returns { fields, hasBlock }.
export function parseMetadata(content, comment) {
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1); // strip BOM
  const c = escapeRe(comment);
  const re = new RegExp(`^${c}\\s*---\\s*\\r?\\n([\\s\\S]*?)^${c}\\s*---\\s*\\r?\\n?`, 'm');
  const m = re.exec(content);
  if (!m) return { fields: {}, hasBlock: false };
  const fields = {};
  const lineRe = new RegExp(`^${c}\\s+([A-Za-z][A-Za-z0-9_-]*)\\s*:\\s*(.*)$`, 'gm');
  let lm;
  while ((lm = lineRe.exec(m[1])) !== null) {
    fields[lm[1]] = lm[2].trim();
  }
  return { fields, hasBlock: true };
}

// Where to place the block within the (BOM-stripped) body, in bytes.
function insertionOffset(body, mode) {
  if (mode === 'top' || mode === 'ps1') return 0;
  const lines = body.split('\n');
  let skip = 0;
  if (mode === 'shebang' || mode === 'py') {
    if (lines[0].startsWith('#!')) skip = 1; // shebang must stay line 1
  }
  if (mode === 'py') {
    // PEP 263 coding declaration must stay within the first two lines.
    for (let i = skip; i < lines.length && i < skip + 2; i++) {
      if (/-\*-/.test(lines[i]) && /coding[:=]/.test(lines[i])) skip = i + 1;
    }
  }
  let off = 0;
  for (let i = 0; i < skip; i++) off += lines[i].length + 1;
  return off;
}

// Insert (or replace) the metadata block, preserving BOM and line endings.
export function insertMetadata(content, comment, fields, mode) {
  let bom = '';
  if (content.charCodeAt(0) === 0xfeff) { bom = '\ufeff'; content = content.slice(1); }

  const c = escapeRe(comment);
  const blockRe = new RegExp(`^${c}\\s*---\\s*\\r?\\n[\\s\\S]*?^${c}\\s*---\\s*\\r?\\n?(?:\\r?\\n)?`, 'm');
  const body = content.replace(blockRe, '');

  const nl = body.includes('\r\n') ? '\r\n' : '\n';
  const blockText = renderMetadata(comment, fields).split('\n').join(nl);
  const off = insertionOffset(body, mode);
  return bom + body.slice(0, off) + blockText + nl + body.slice(off);
}

// ---- file operations ----

export function addMetadataToFile(filePath, fields) {
  const ext = path.extname(filePath).toLowerCase();
  const spec = SPECS[ext];
  if (!spec) return { written: false, reason: `Unsupported script extension "${ext}".` };
  const content = fs.readFileSync(filePath, 'utf8');
  fs.writeFileSync(filePath, insertMetadata(content, spec.comment, fields, spec.mode));
  return { written: true };
}

// Orchestrate `script register`: validate, move into System/scripts/<project>/
// if not already there, then write metadata. Returns { dest, moved } | { error }.
export function registerScript(inputPath, opts) {
  const abs = path.resolve(inputPath);
  if (!fs.existsSync(abs)) return { error: `File not found: ${inputPath}` };
  const ext = path.extname(abs).toLowerCase();
  if (!SPECS[ext]) {
    return { error: `Unsupported script extension "${ext}". Allowed: ${SCRIPT_EXTENSIONS.join(', ')}` };
  }
  const name = opts.project;
  if (!name || !isValidProjectName(name)) {
    return { error: `Invalid project/service name "${name}". Use kebab-case.` };
  }

  const fields = {
    project: name,
    description: opts.description,
    device: opts.device,
    run: opts.run,
    depends: opts.depends,
  };

  const root = path.resolve(scriptsDir());
  const inside = abs === root || abs.startsWith(root + path.sep);

  let dest = abs;
  let moved = false;
  if (!inside) {
    const destDir = serviceScriptsDir(name);
    fs.mkdirSync(destDir, { recursive: true });
    dest = path.join(destDir, path.basename(abs));
    if (fs.existsSync(dest) && !opts.force) {
      return { error: `Destination exists: ${dest}. Use --force to overwrite.` };
    }
    if (abs !== dest) {
      fs.renameSync(abs, dest);
      moved = true;
    }
  }

  const res = addMetadataToFile(dest, fields);
  if (!res.written) return { error: res.reason };
  return { dest, moved };
}

// ---- list / scan ----

// Directories to skip while walking: package/tooling internals, not runnable
// workspace scripts. `node_modules` (npm deps), `.opencode` (tool state), and
// any other dot-dir (.git, .reasonix, …) are noise for `scan`.
const SKIP_DIRS = new Set(['node_modules', '.git', '.opencode', '.reasonix']);

function walk(dir, cb) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && (SKIP_DIRS.has(entry.name) || entry.name.startsWith('.'))) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, cb);
    else if (entry.isFile()) cb(full);
  }
}

// List every registered script under System/scripts/ with parsed metadata.
export function listScripts() {
  const root = scriptsDir();
  if (!fs.existsSync(root)) return [];
  const out = [];
  walk(root, (filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    if (!SPECS[ext]) return;
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(root, filePath);
    const parts = rel.split(path.sep);
    const service = parts.length > 1 ? parts[0] : '(root)';
    const { fields } = parseMetadata(content, SPECS[ext].comment);
    out.push({ service, file: path.basename(filePath), path: filePath, ...fields });
  });
  return out.sort((a, b) => `${a.service}/${a.file}`.localeCompare(`${b.service}/${b.file}`));
}

// Find stray scripts under Projects/ and System/Archived/. `.js` is report-only
// (could be real extension/app code). With `fix`, move others to System/scripts/<project>/.
export function scanStrayScripts({ fix = false } = {}) {
  const found = [];
  for (const base of [projectsDir(), systemArchivedDir()]) {
    if (!fs.existsSync(base)) continue;
    walk(base, (filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      if (!SPECS[ext]) return;
      const service = path.relative(base, filePath).split(path.sep)[0];
      const item = { path: filePath, ext, service, moved: false };
      if (fix && ext !== '.js') {
        const destDir = serviceScriptsDir(service);
        fs.mkdirSync(destDir, { recursive: true });
        const dest = path.join(destDir, path.basename(filePath));
        if (fs.existsSync(dest)) {
          item.skipped = `destination exists: ${dest}`;
        } else {
          fs.renameSync(filePath, dest);
          item.moved = true;
          item.path = dest;
          addMetadataToFile(dest, { project: service });
        }
      }
      found.push(item);
    });
  }
  return found;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

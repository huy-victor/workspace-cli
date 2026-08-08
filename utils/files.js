// utils/files.js — Markdown file helpers
// Read/write with auto-create, dated-heading ensure, dedup-append.

import fs from 'node:fs';
import path from 'node:path';

export function readFile(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
}

export function ensureFile(filePath, initialContent) {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, initialContent);
    return true; // created
  }
  return false;
}

export function appendText(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, text);
}

// Ensure a `## [YYYY-MM-DD HH:MM]` heading exists in a month file, then append entry under it.
// If heading already exists (same minute), append under it; else add new heading at end.
// Returns { heading: string, created: boolean }.
export function ensureDatedHeadingAndAppend(filePath, heading, entryLines) {
  const content = readFile(filePath) || '';
  const blockRe = new RegExp(`## \\[${escapeRe(heading)}\\]\\s*\\n([\\s\\S]*?)(?=\\n## \\[|\\s*$)`, 'm');
  const existing = blockRe.exec(content);
  if (existing) {
    // append under existing heading block: insert after the block's content
    const insertAt = existing.index + existing[0].length;
    const entryBlock = `${entryLines.join('\n')}\n`;
    const updated = content.slice(0, insertAt) + entryBlock + content.slice(insertAt);
    fs.writeFileSync(filePath, updated);
    return { heading, created: false };
  }
  // new heading: ensure content ends with blank line, then append
  const sep = content === '' || content.endsWith('\n\n') ? '' : content.endsWith('\n') ? '\n' : '\n\n';
  const block = `${sep}## [${heading}]\n${entryLines.join('\n')}\n`;
  fs.appendFileSync(filePath, block);
  return { heading, created: true };
}

// Escape regex special chars for safe interpolation
function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

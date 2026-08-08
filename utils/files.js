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
  const existing = new RegExp(`^## \\[${heading}\\]\\s*$`, 'm');
  if (existing.test(content)) {
    // append under existing heading
    let updated = content.replace(
      existing,
      (match) => `${match}\n${entryLines.join('\n')}`
    );
    // if heading was last line (no trailing newline), ensure newline before next section
    if (!updated.endsWith('\n')) updated += '\n';
    fs.writeFileSync(filePath, updated);
    return { heading, created: false };
  }
  // new heading: ensure content ends with blank line, then append
  const sep = content === '' || content.endsWith('\n\n') ? '' : content.endsWith('\n') ? '\n' : '\n\n';
  const block = `${sep}## [${heading}]\n${entryLines.join('\n')}\n`;
  fs.appendFileSync(filePath, block);
  return { heading, created: true };
}

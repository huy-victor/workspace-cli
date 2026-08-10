// utils/lessons.js — Lessons/ operations
// Lessons live at the workspace root (not under a project). Filename is the
// kebab-case slug of the title. Template sections from Lessons/instruction.md.
// Empty sections are omitted; the CLI does not write placeholder content.

import fs from 'node:fs';
import { lessonsDir, lessonPath, listLessons } from './paths.js';
import { readFile } from './files.js';

// "Browser Chrome CDP" → "browser-chrome-cdp"; collapses runs of spaces/dashes.
export function slugifyTitle(title) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
  if (!slug) throw new Error('Lesson title must contain at least one letter or digit.');
  return slug;
}

// Ordered template sections with their keys.
const SECTION_DEFS = [
  ['context', 'Context', 'Context'],
  ['symptom', 'Symptom', 'Symptom'],
  ['wrongAssumption', 'Wrong Assumption', 'Wrong assumption that caused confusion or delay'],
  ['rootCause', 'Root Cause', 'Root Cause'],
  ['fix', 'Fix', 'Fix'],
  ['verification', 'Verification', 'Verification'],
  ['prevention', 'Prevention', 'Prevention'],
];

// Create a lesson file. opts: { title, tags, ...sections, debugChecklist[], relatedFiles[] }
// Returns { created, slug } or { created:false, reason }.
export function addLesson(opts) {
  if (!opts.title || !opts.title.trim()) {
    return { created: false, reason: 'Lesson title is required.' };
  }
  let slug;
  try {
    slug = slugifyTitle(opts.title);
  } catch (e) {
    return { created: false, reason: e.message };
  }
  const p = lessonPath(slug);
  if (fs.existsSync(p)) {
    return { created: false, reason: `Lesson already exists: ${slug}.md` };
  }

  const lines = [`# ${opts.title.trim()}`, ''];
  if (opts.tags && opts.tags.trim()) {
    lines.push('## Tags', opts.tags.trim(), '');
  }
  for (const [key, heading, _semantics] of SECTION_DEFS) {
    const value = opts[key];
    if (value && value.trim()) {
      lines.push(`## ${heading}`, value.trim(), '');
    }
  }
  const checklist = (opts.debugChecklist || []).filter((c) => c && c.trim());
  if (checklist.length > 0) {
    lines.push('## Debug Checklist');
    for (const c of checklist) lines.push(`- ${c.trim()}`);
    lines.push('');
  }
  const related = (opts.relatedFiles || []).filter((r) => r && r.trim());
  if (related.length > 0) {
    lines.push('## Related Files');
    for (const r of related) lines.push(`- ${r.trim()}`);
    lines.push('');
  }

  // Strip trailing blank lines, ensure single trailing newline.
  let content = lines.join('\n').replace(/\s*$/, '') + '\n';
  fs.mkdirSync(lessonsDir(), { recursive: true });
  fs.writeFileSync(p, content);
  return { created: true, slug };
}

// List lessons. Returns array of { slug, title, tags }.
export function readLessons() {
  return listLessons().map((slug) => {
    const content = readFile(lessonPath(slug)) || '';
    const title = (content.match(/^#\s+(.+)$/m) || [])[1] || slug;
    const tags = (content.match(/^## Tags\s*$/m) && content.match(/^## Tags\s*\r?\n(.+)$/m)) || null;
    return { slug, title, tags: tags ? tags[1].trim() : '' };
  });
}

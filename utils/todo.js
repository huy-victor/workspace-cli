// utils/todo.js — todo.md operations
// todo.md format: header comment + "- [ ] Task" / "- [x] Task"

import fs from 'node:fs';
import { todoPath } from './paths.js';
import { TODO_HEADER, todoTemplate } from './templates.js';
import { readFile, ensureFile } from './files.js';

// Ensure todo.md exists with header. Returns path.
export function ensureTodoFile(projectName) {
  const p = todoPath(projectName);
  ensureFile(p, todoTemplate(projectName));
  return p;
}

// Parse todo.md into { tasks: [{checked, text}] }
export function parseTodo(content) {
  const tasks = [];
  for (const line of content.split('\n')) {
    const m = line.match(/^- \[( |x)\] (.+)$/);
    if (m) tasks.push({ checked: m[1] === 'x', text: m[2] });
  }
  return tasks;
}

// List ## headings (sections) present in the todo file content, in order.
export function listSections(content) {
  const sections = [];
  for (const line of (content || '').split('\n')) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) sections.push(m[1]);
  }
  return sections;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Add a task (unchecked). When `section` names a heading that doesn't exist,
// the heading is created first (with a blank line) then the task is added under it.
export function addTask(projectName, taskText, section) {
  const p = ensureTodoFile(projectName);
  const content = readFile(p) || '';
  // reject exact duplicates (case-sensitive)
  if (parseTodo(content).some((t) => t.text === taskText)) {
    return { added: false, duplicate: true, text: taskText };
  }
  if (!section) {
    fs.writeFileSync(p, `${content.replace(/\s*$/, '')}\n\n- [ ] ${taskText}\n`);
    return { added: true, duplicate: false, text: taskText };
  }
  const lines = content.split('\n');
  const heading = new RegExp(`^##\\s+${escapeRegex(section)}\\s*$`, 'i');
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) {
    // Section missing → create it at the end, then add the task under it.
    const trimmed = content.replace(/\s*$/, '');
    const body = `${trimmed}\n\n## ${section}\n\n- [ ] ${taskText}\n`;
    fs.writeFileSync(p, body);
    return { added: true, duplicate: false, sectionCreated: true, text: taskText, section };
  }
  let end = start + 1;
  while (end < lines.length && !/^##\s+/.test(lines[end])) end += 1;
  let insertAt = end;
  while (insertAt > start + 1 && lines[insertAt - 1] === '') insertAt -= 1;
  lines.splice(insertAt, end - insertAt, `- [ ] ${taskText}`, '');
  fs.writeFileSync(p, `${lines.join('\n').replace(/\s*$/, '')}\n`);
  return { added: true, duplicate: false, text: taskText, section };
}

// Mark task complete. Matches by exact text (case-insensitive) first occurrence.
// Returns {found, task}
export function completeTask(projectName, taskText) {
  const p = ensureTodoFile(projectName);
  const content = readFile(p) || '';
  const lines = content.split('\n');
  const idx = lines.findIndex((line) => {
    const m = line.match(/^- \[( |x)\] (.+)$/);
    return m && m[2].toLowerCase() === taskText.toLowerCase();
  });
  if (idx === -1) return { found: false };
  const text = lines[idx].replace(/^- \[( |x)\] /, '');
  lines[idx] = `- [x] ${text}`;
  fs.writeFileSync(p, lines.join('\n'));
  return { found: true, task: { checked: true, text } };
}

// Remove a task (exact case-insensitive match). Returns {found, task}
export function removeTask(projectName, taskText) {
  const p = ensureTodoFile(projectName);
  const content = readFile(p) || '';
  const lines = content.split('\n');
  const idx = lines.findIndex((line) => {
    const m = line.match(/^- \[( |x)\] (.+)$/);
    return m && m[2].toLowerCase() === taskText.toLowerCase();
  });
  if (idx === -1) return { found: false };
  const [removed] = lines.splice(idx, 1);
  fs.writeFileSync(p, lines.join('\n'));
  return { found: true, task: { checked: /^- \[x\]/.test(removed), text: removed.replace(/^- \[( |x)\] /, '') } };
}

// List tasks. Returns array of {checked, text}
export function listTasks(projectName) {
  const p = todoPath(projectName);
  if (!fs.existsSync(p)) return [];
  return parseTodo(readFile(p) || '');
}

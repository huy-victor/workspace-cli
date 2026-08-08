// utils/todo.js — todo.md operations
// todo.md format: header comment + "- [ ] Task" / "- [x] Task"

import fs from 'node:fs';
import path from 'node:path';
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

// Rebuild todo.md body from tasks (preserve header/comment lines before first task).
function writeTasks(projectName, content, tasks) {
  const lines = content.split('\n');
  let cut = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^- \[( |x)\] /.test(lines[i])) { cut = i; break; }
    cut = i + 1;
  }
  const header = lines.slice(0, cut).join('\n').replace(/\n+$/, '') + '\n\n';
  let body = header;
  for (const t of tasks) body += `- [${t.checked ? 'x' : ' '}] ${t.text}\n`;
  fs.writeFileSync(todoPath(projectName), body);
}

// Add a task (unchecked). Returns {added: true, text}
export function addTask(projectName, taskText) {
  const p = ensureTodoFile(projectName);
  const content = readFile(p) || '';
  // reject exact duplicates (case-sensitive)
  if (parseTodo(content).some((t) => t.text === taskText)) {
    return { added: false, duplicate: true, text: taskText };
  }
  writeTasks(projectName, content, [...parseTodo(content), { checked: false, text: taskText }]);
  return { added: true, duplicate: false, text: taskText };
}

// Mark task complete. Matches by exact text (case-insensitive) first occurrence.
// Returns {found, task}
export function completeTask(projectName, taskText) {
  const p = ensureTodoFile(projectName);
  const content = readFile(p) || '';
  const tasks = parseTodo(content);
  const idx = tasks.findIndex((t) => t.text.toLowerCase() === taskText.toLowerCase());
  if (idx === -1) return { found: false };
  tasks[idx].checked = true;
  writeTasks(projectName, content, tasks);
  return { found: true, task: tasks[idx] };
}

// Remove a task (exact case-insensitive match). Returns {found, task}
export function removeTask(projectName, taskText) {
  const p = ensureTodoFile(projectName);
  const content = readFile(p) || '';
  const tasks = parseTodo(content);
  const idx = tasks.findIndex((t) => t.text.toLowerCase() === taskText.toLowerCase());
  if (idx === -1) return { found: false };
  const [removed] = tasks.splice(idx, 1);
  writeTasks(projectName, content, tasks);
  return { found: true, task: removed };
}

// List tasks. Returns array of {checked, text}
export function listTasks(projectName) {
  const p = todoPath(projectName);
  if (!fs.existsSync(p)) return [];
  return parseTodo(readFile(p) || '');
}

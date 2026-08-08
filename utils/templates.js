// utils/templates.js — Markdown templates per workspace convention
// Formats locked in project.md (2026-07):
//   todo.md: header + "- [ ] Task" / "- [x] Task"
//   done.md: header + "# Done" + "## [YYYY-MM-DD HH:MM]" + "- [x] Task" + Goal/Result/Verification
//   work-log: header + "## [YYYY-MM-DD HH:MM]" + Device/Done/Next/Notes
//   project.md: # Name / ## Status / ## Requirements / ## Description

export const TODO_HEADER = `<!-- Keep this file clean, active, and short. When Bơ tell you things about to-do, it mean this file. Update status to in_progress here. Move to done.md when finished. -->`;

export const DONE_HEADER = '# Done';

export const WORKLOG_HEADER = `<!-- Chronological summary of each session for the current month.
Verify the currently active device (VICTORHUYPC or VICTORHUYDELL) and use its report. -->`;

// todo.md full skeleton (new file)
export function todoTemplate(projectName) {
  return `# ${projectName} To-Do\n\n${TODO_HEADER}\n`;
}

// done.md skeleton for a fresh month file
export function doneTemplate() {
  return `${DONE_HEADER}\n`;
}

// work-log.md skeleton for a fresh month file
export function worklogTemplate(projectName) {
  return `${WORKLOG_HEADER}\n\n# ${projectName} Work Log\n`;
}

// Single done entry under a dated heading
// details: { goal, result, verification } all optional strings
export function doneEntry(task, details = {}) {
  const lines = [`- [x] ${task}`];
  if (details.goal) lines.push(`  - **Goal:** ${details.goal}`);
  if (details.result) lines.push(`  - **Final result:** ${details.result}`);
  if (details.verification) lines.push(`  - **Verification:** ${details.verification}`);
  return lines.join('\n');
}

// Single work-log entry under a dated heading
export function worklogEntry({ deviceName, done, next, notes }) {
  const lines = [`- **Device:** ${deviceName}`, `  - **Done:** ${done}`, `  - **Next:** ${next}`];
  if (notes) lines.push(`  - **Notes:** ${notes}`);
  return lines.join('\n');
}

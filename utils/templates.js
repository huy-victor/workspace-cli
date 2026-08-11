// utils/templates.js — Markdown templates per workspace convention
// Formats locked in project.md (2026-07):
//   todo.md: header + "- [ ] Task" / "- [x] Task"
//   done.md: header + "# Done" + "## [YYYY-MM-DD HH:MM]" + "- [x] Task" + Goal/Result/Verification
//   work-log: header + "## [YYYY-MM-DD HH:MM]" + Device/Done/Next/Notes
//   project.md: # Name / ## Status / ## Requirements / ## Description

export const TODO_HEADER = '<!-- Managed by workspace CLI (exzcli). Use `exzcli todo add` for new tasks and `exzcli done add --from-todo` to record completion. -->';

export const DONE_HEADER = '# Done';

export const WORKLOG_HEADER = `<!-- Managed by workspace CLI (exzcli). Timestamps and device detection are automatic. -->`;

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

#!/usr/bin/env node
// bin/workspace.js — CLI entrypoint
// Guided-form CLI: system retrieves what it can (Date, Device, project list),
// only asks the AI for authored content. Design locked in project.md.

import { Command } from 'commander';
import { device } from '../utils/device.js';
import { workspaceRoot, checkWorkspaceRoot } from '../utils/paths.js';
import { resolveProject } from '../utils/prompt.js';
import * as todo from '../utils/todo.js';
import * as done from '../utils/done.js';
import { currentMonth } from '../utils/date.js';

const program = new Command();

program
  .name('workspace')
  .description('Manage workspace docs (todo/done/log) with guided-form conventions')
  .version('0.1.0');

// Fail fast: device must be known (guided form requires it) and workspace root must exist.
program.hook('preAction', () => {
  if (device() === 'UNKNOWN') {
    console.error('[workspace] Cannot detect device. Set COMPUTERNAME or WORKSPACE_DEVICE.');
    process.exit(1);
  }
  const rootErr = checkWorkspaceRoot();
  if (rootErr) {
    console.error(`[workspace] ${rootErr}`);
    process.exit(1);
  }
});

// ---- todo ----
const todoCmd = program.command('todo').description('Manage todo.md (add/complete/remove/list)');

todoCmd.command('add <task>')
  .description('Add a task (unchecked)')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    const res = todo.addTask(name, task);
    if (res.duplicate) console.log(`[workspace] Todo already exists: "${task}"`);
    else console.log(`[workspace] Added todo: "${task}" (project: ${name})`);
  });

todoCmd.command('complete <task>')
  .description('Mark a task complete')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    const res = todo.completeTask(name, task);
    if (res.found) console.log(`[workspace] Completed: "${res.task.text}" (project: ${name})`);
    else console.log(`[workspace] Todo not found: "${task}" (project: ${name})`);
  });

todoCmd.command('remove <task>')
  .description('Remove a task')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    const res = todo.removeTask(name, task);
    if (res.found) console.log(`[workspace] Removed: "${res.task.text}" (project: ${name})`);
    else console.log(`[workspace] Todo not found: "${task}" (project: ${name})`);
  });

todoCmd.command('list')
  .description('List tasks')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const tasks = todo.listTasks(name);
    if (tasks.length === 0) {
      console.log(`[workspace] No tasks in todo.md (project: ${name})`);
      return;
    }
    console.log(`[workspace] Todo (${name}):`);
    tasks.forEach((t) => console.log(`  ${t.checked ? '[x]' : '[ ]'} ${t.text}`));
  });

// ---- done ----
const doneCmd = program.command('done').description('Manage done log (add/list)');

doneCmd.command('add <task>')
  .description('Add a done entry for a task')
  .option('--from-todo', 'also mark the task complete in todo.md')
  .option('--goal <text>', 'goal (optional)')
  .option('--result <text>', 'final result (optional)')
  .option('--verification <text>', 'verification (optional)')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    const res = done.addDone(name, {
      task,
      goal: opts.goal,
      result: opts.result,
      verification: opts.verification,
      fromTodo: opts.fromTodo,
    });
    if (res.notInTodo) {
      console.log(`[workspace] --from-todo given but task not in todo.md: "${task}"`);
      return;
    }
    console.log(`[workspace] Done entry added: "${res.task}" (project: ${name}, ${res.heading})`);
  });

doneCmd.command('list')
  .description('List done entries for a month')
  .option('--month <YYYY-MM>', `month (default: current ${currentMonth()})`)
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const month = opts.month || currentMonth();
    const entries = done.listDone(name, month);
    if (entries.length === 0) {
      console.log(`[workspace] No done entries for ${month} (project: ${name})`);
      return;
    }
    console.log(`[workspace] Done entries (${name}, ${month}):`);
    for (const e of entries) {
      console.log(`  [${e.heading}] ${e.task}`);
      if (e.goal) console.log(`      Goal: ${e.goal}`);
      if (e.result) console.log(`      Result: ${e.result}`);
      if (e.verification) console.log(`      Verification: ${e.verification}`);
    }
  });

// ---- placeholders Phase 4 ----
const phases = () => {
  console.error('[workspace] Phase 4 commands not implemented yet (log/project/archive).');
  process.exitCode = 1;
};
program.command('log').description('log add/list (Phase 4)').action(phases);
program.command('project').description('project init/list/status (Phase 4)').action(phases);
program.command('archive').description('archive month (Phase 4)').action(phases);

// Show resolved workspace root (runs before preAction hook, so check explicitly)
program.option('--root', 'print resolved workspace root and exit');
program.on('option:root', () => {
  const rootErr = checkWorkspaceRoot();
  if (rootErr) {
    console.error(`[workspace] ${rootErr}`);
    process.exit(1);
  }
  console.log(workspaceRoot());
  process.exit(0);
});

program.parseAsync(process.argv).catch((err) => {
  if (err?.code !== 'commander.helpDisplayed') {
    console.error(`[workspace] ${err?.message || err}`);
    process.exitCode = 1;
  }
});

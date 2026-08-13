#!/usr/bin/env node
// bin/workspace.js — CLI entrypoint
// Guided-form CLI: system retrieves what it can (Date, Device, project list),
// only asks the AI for authored content. Design locked in project.md.

import { Command } from 'commander';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { device } from '../utils/device.js';
import { workspaceRoot, checkWorkspaceRoot, projectDir, todoPath, listArchivedProjects } from '../utils/paths.js';
import { resolveProject } from '../utils/prompt.js';
import * as todo from '../utils/todo.js';
import * as done from '../utils/done.js';
import * as log from '../utils/log.js';
import * as project from '../utils/project.js';
import * as archive from '../utils/archive.js';
import * as lessons from '../utils/lessons.js';
import * as scripts from '../utils/scripts.js';
import { currentMonth } from '../utils/date.js';
import { readFile } from '../utils/files.js';

// Single source of truth for the version: package.json (avoids a hardcoded
// copy drifting out of sync, as happened with 0.2.0 vs 0.2.1).
const pkg = JSON.parse(
  fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8'),
);

const program = new Command();

program
  .name('exzcli')
  .description('Manage workspace docs (todo/done/log) with guided-form conventions')
  .version(pkg.version);

// Fail fast: device must be known (guided form requires it) and workspace root must exist.
program.hook('preAction', () => {
  if (device() === 'UNKNOWN') {
    console.error('[exzcli] Cannot detect device. Set COMPUTERNAME or WORKSPACE_DEVICE.');
    process.exit(1);
  }
  const rootErr = checkWorkspaceRoot();
  if (rootErr) {
    console.error(`[exzcli] ${rootErr}`);
    process.exit(1);
  }
});

// ---- todo ----
const todoCmd = program.command('todo').description('Manage todo.md (add/complete/remove/list/sections)');

// Guided section selection for `todo add`. Only runs when the file has ≥1 ## heading.
// Returns a section name, a new section name (create), or null for "end of file".
function promptForSection(name) {
  const content = readFile(todoPath(name));
  const sections = todo.listSections(content);
  if (sections.length === 0) return null; // no sections → append at end, no prompt

  const choices = [...sections, '(new) Create new section', '(none) No section (end of file)'];
  console.error('\nChoose a section (enter number, default none):');
  choices.forEach((c, i) => console.error(`  ${i + 1}) ${c}`));
  console.error('');

  const choice = readStdinLine2();
  if (choice === null || choice.trim() === '') return null; // none
  const idx = Number.parseInt(choice.trim(), 10);
  if (!Number.isInteger(idx) || idx < 1 || idx > choices.length) {
    throw new Error(`Invalid choice "${choice.trim()}". Pick a number 1-${choices.length}, or empty for no section.`);
  }
  if (idx <= sections.length) return sections[idx - 1];
  if (idx === sections.length + 1) {
    console.error('Section name: ');
    const name = readStdinLine2();
    if (name === null || name.trim() === '') throw new Error('No section name given. Rerun with --section <name>.');
    return name.trim();
  }
  return null; // (none) → end of file
}

// Read one line from stdin. Returns null on EOF/empty.
function readStdinLine2() {
  try {
    const buf = Buffer.alloc(65536);
    const bytes = fs.readSync(0, buf, 0, buf.length, null);
    if (bytes <= 0) return null;
    return buf.toString('utf8', 0, bytes).split(/\r?\n/)[0].trim();
  } catch {
    return null;
  }
}

todoCmd.command('add <task>')
  .description('Add a task (unchecked)')
  .option('--section <heading>', 'add under a ## section; created automatically if missing')
  .option('--no-section', 'append at end of file (skip the section picker)')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    let section = opts.section;
    if (!section && !opts.noSection) {
      section = promptForSection(name);
    }
    const res = todo.addTask(name, task, section);
    if (res.duplicate) console.log(`[exzcli] Todo already exists: "${task}"`);
    else if (res.sectionCreated) console.log(`[exzcli] Added todo: "${task}" (project: ${name}, new section: ${section})`);
    else console.log(`[exzcli] Added todo: "${task}" (project: ${name}${section ? `, section: ${section}` : ''})`);
  });

todoCmd.command('sections')
  .description('List ## sections in todo.md')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const sections = todo.listSections(readFile(todoPath(name)));
    if (sections.length === 0) {
      console.log('[exzcli] No sections in todo.md');
      return;
    }
    console.log(`[exzcli] Sections (${name}):`);
    sections.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
  });

todoCmd.command('complete <task>')
  .description('Mark a task complete')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    const res = todo.completeTask(name, task);
    if (res.found) console.log(`[exzcli] Completed: "${res.task.text}" (project: ${name})`);
    else console.log(`[exzcli] Todo not found: "${task}" (project: ${name})`);
  });

todoCmd.command('remove <task>')
  .description('Remove a task')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (task, opts) => {
    const { name } = resolveProject(opts.project);
    const res = todo.removeTask(name, task);
    if (res.found) console.log(`[exzcli] Removed: "${res.task.text}" (project: ${name})`);
    else console.log(`[exzcli] Todo not found: "${task}" (project: ${name})`);
  });

todoCmd.command('list')
  .description('List tasks')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const tasks = todo.listTasks(name);
    if (tasks.length === 0) {
      console.log(`[exzcli] No tasks in todo.md (project: ${name})`);
      return;
    }
    console.log(`[exzcli] Todo (${name}):`);
    tasks.forEach((t) => console.log(`  ${t.checked ? '[x]' : '[ ]'} ${t.text}`));
  });

// ---- done ----
const doneCmd = program.command('done').description('Manage done log (add/list)');

doneCmd.command('add <task>')
  .description('Add a done entry for a task')
  .option('--from-todo', 'also mark the task [x] in todo.md')
  .option('--goal <text>', 'written into <YYYY-MM>-done.md with the task (optional)')
  .option('--result <text>', 'written into <YYYY-MM>-done.md with the task (optional)')
  .option('--verification <text>', 'written into <YYYY-MM>-done.md with the task (optional)')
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
      console.log(`[exzcli] --from-todo given but task not in todo.md: "${task}"`);
      return;
    }
    console.log(`[exzcli] Done entry added: "${res.task}" (project: ${name}, ${res.heading})`);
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
      console.log(`[exzcli] No done entries for ${month} (project: ${name})`);
      return;
    }
    console.log(`[exzcli] Done entries (${name}, ${month}):`);
    for (const e of entries) {
      console.log(`  [${e.heading}] ${e.task}`);
      if (e.goal) console.log(`      Goal: ${e.goal}`);
      if (e.result) console.log(`      Result: ${e.result}`);
      if (e.verification) console.log(`      Verification: ${e.verification}`);
    }
  });

// ---- log ----
const logCmd = program.command('log').description('Manage work-log (add/list)');

logCmd.command('add')
  .description('Add a work-log entry (Date + Device auto)')
  .requiredOption('--done <text>', 'what was done (required)')
  .requiredOption('--next <text>', 'what is next (required)')
  .option('--notes <text>', 'notes (optional)')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const res = log.addLog(name, { done: opts.done, next: opts.next, notes: opts.notes });
    console.log(`[exzcli] Log entry added (project: ${name}, ${res.heading})`);
  });

logCmd.command('list')
  .description('List work-log entries for a month')
  .option('--month <YYYY-MM>', `month (default: current ${currentMonth()})`)
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const month = opts.month || currentMonth();
    const entries = log.listLog(name, month);
    if (entries.length === 0) {
      console.log(`[exzcli] No work-log entries for ${month} (project: ${name})`);
      return;
    }
    console.log(`[exzcli] Work-log (${name}, ${month}):`);
    for (const e of entries) {
      console.log(`  [${e.heading}] ${e.device}`);
      if (e.done) console.log(`      Done: ${e.done}`);
      if (e.next) console.log(`      Next: ${e.next}`);
      if (e.notes) console.log(`      Notes: ${e.notes}`);
    }
  });

// ---- project ----
const projectCmd = program.command('project').description('Manage projects (init/list/status)');

projectCmd.command('init')
  .description('Create a new project')
  .requiredOption('--name <kebab>', 'project name (kebab-case)')
  .option('--desc <text>', 'project description')
  .action(async (opts) => {
    const res = project.initProject({ name: opts.name, desc: opts.desc });
    if (res.created) console.log(`[exzcli] Project created: ${res.name} (${projectDir(res.name)})`);
    else {
      console.error(`[exzcli] ${res.reason}`);
      process.exitCode = 1;
    }
  });

projectCmd.command('list')
  .description('List projects (active + archived)')
  .action(async () => {
    const projects = project.listAllProjects();
    if (projects.length === 0) {
      console.log('[exzcli] No projects found.');
    } else {
      console.log('[exzcli] Projects:');
      projects.forEach((p) => {
        const st = project.getStatus(p);
        console.log(`  ${p} (${st ? st.status : '?'})`);
      });
    }
    const archived = listArchivedProjects();
    if (archived.length > 0) {
      console.log('[exzcli] Archived projects (System/Archived):');
      archived.forEach((p) => {
        const st = project.getStatus(p);
        console.log(`  ${p} (${st ? st.status : '?'})`);
      });
    }
  });

projectCmd.command('status')
  .description('Show or set project status')
  .option('--name <kebab>', 'project name (default: guided list)')
  .option('--set <Active|Satisfied|Done>', 'set status')
  .action(async (opts) => {
    const { name } = resolveProject(opts.name, true); // allow finding archived projects too
    if (opts.set) {
      const res = project.setStatus(name, opts.set);
      if (res.error) {
        console.error(`[exzcli] ${res.error}`);
        process.exitCode = 1;
        return;
      }
      console.log(`[exzcli] ${name}: status → ${res.status}`);
      if (res.archived) {
        const { monthFiles } = res.archived;
        if (monthFiles > 0) console.log(`[exzcli] Archived ${monthFiles} month file(s) → ${name}/Archived/`);
        console.log(`[exzcli] Project moved to System/Archived/${name}`);
      }
      if (res.restored) {
        console.log(`[exzcli] Project restored from System/Archived/${name}`);
      }
      return;
    }
    const st = project.getStatus(name);
    console.log(`[exzcli] ${name}: ${st ? st.status : 'Unknown'}`);
  });

// ---- lesson ----
const lessonCmd = program.command('lesson').description('Manage workspace Lessons/ (add/list)');

function splitList(v) {
  if (!v) return [];
  return v.split(',').map((s) => s.trim()).filter(Boolean);
}

lessonCmd.command('add')
  .description('Create a lesson file from the standard template (workspace-level)')
  .requiredOption('--title <text>', 'lesson title; filename is auto-derived as kebab-case')
  .option('--tags <tags>', 'comma-separated keywords')
  .option('--context <text>', 'what was being attempted')
  .option('--symptom <text>', 'what failed; what the user/agent observed')
  .option('--wrong-assumption <text>', 'assumption that caused the confusion or delay')
  .option('--root-cause <text>', 'the actual cause of the issue (not the symptom)')
  .option('--fix <text>', 'what fixed it')
  .option('--verification <text>', 'how the fix was confirmed')
  .option('--prevention <text>', 'what future agents should do differently')
  .option('--debug-checklist <items>', 'comma-separated debugging steps (one "- item" per line)')
  .option('--related-files <paths>', 'comma-separated related file references')
  .action(async (opts) => {
    const res = lessons.addLesson({
      title: opts.title,
      tags: opts.tags,
      context: opts.context,
      symptom: opts.symptom,
      wrongAssumption: opts.wrongAssumption,
      rootCause: opts.rootCause,
      fix: opts.fix,
      verification: opts.verification,
      prevention: opts.prevention,
      debugChecklist: splitList(opts.debugChecklist),
      relatedFiles: splitList(opts.relatedFiles),
    });
    if (res.created) console.log(`[exzcli] Lesson created: ${res.slug}.md`);
    else {
      console.error(`[exzcli] ${res.reason}`);
      process.exitCode = 1;
    }
  });

lessonCmd.command('list')
  .description('List lessons in Lessons/ (title + tags)')
  .action(async () => {
    const items = lessons.readLessons();
    if (items.length === 0) {
      console.log('[exzcli] No lessons found.');
      return;
    }
    console.log('[exzcli] Lessons:');
    for (const item of items) {
      const tagText = item.tags ? ` (${item.tags})` : '';
      console.log(`  ${item.slug}.md — ${item.title}${tagText}`);
    }
  });

// ---- archive ----
const archiveCmd = program.command('archive').description('Manually archive month files');

archiveCmd.command('month')
  .description('Archive month files for a project (default: all older than current month)')
  .option('--month <YYYY-MM>', 'specific month to archive')
  .option('--project <name>', 'project name (default: guided list)')
  .action(async (opts) => {
    const { name } = resolveProject(opts.project);
    const res = archive.archiveMonth(name, opts.month);
    if (res.error) {
      console.error(`[exzcli] ${res.error}`);
      process.exitCode = 1;
      return;
    }
    if (res.archived.length === 0) {
      console.log(`[exzcli] Nothing to archive (project: ${name})`);
      return;
    }
    for (const m of res.archived) {
      console.log(`[exzcli] Moved ${path.basename(m.from)} to Archived/`);
    }
  });

archiveCmd.command('all')
  .description('Archive month files for ALL projects (older than current month)')
  .action(async () => {
    const { results } = archive.archiveAll();
    let total = 0;
    for (const r of results) {
      if (r.archived.length === 0) continue;
      total += r.archived.length;
      console.log(`[exzcli] ${r.project}:`);
      for (const m of r.archived) {
        console.log(`  Moved ${path.basename(m.from)} to Archived/`);
      }
    }
    console.log(total === 0
      ? '[exzcli] Nothing to archive across all projects.'
      : `[exzcli] Archived ${total} file(s) across ${results.filter((r) => r.archived.length > 0).length} project(s).`);
  });

// ---- script ----
const scriptCmd = program.command('script').description('Manage runnable scripts under System/scripts/ (metadata + placement)');

scriptCmd.command('register <file>')
  .description('Add embedded metadata + place script under System/scripts/<project>/')
  .requiredOption('--project <name>', 'service/project name (kebab-case) → System/scripts/<name>/')
  .option('--description <text>', 'one-line description of what the script does')
  .option('--device <any|PC|Dell|phone>', 'where the script runs (default: any)')
  .option('--run <text>', 'how to run, e.g. `python3 oracle_claimer.py`')
  .option('--depends <text>', 'dependencies, e.g. `telegram.env, playwright`')
  .option('--force', 'overwrite destination if it already exists')
  .action(async (file, opts) => {
    const res = scripts.registerScript(file, {
      project: opts.project,
      description: opts.description,
      device: opts.device,
      run: opts.run,
      depends: opts.depends,
      force: opts.force,
    });
    if (res.error) {
      console.error(`[exzcli] ${res.error}`);
      process.exitCode = 1;
      return;
    }
    console.log(`[exzcli] Registered: ${res.dest}${res.moved ? ' (moved)' : ''}`);
  });

scriptCmd.command('list')
  .description('List registered scripts (service | file | device | description)')
  .option('--project <name>', 'filter by service/project name')
  .action(async (opts) => {
    const items = scripts.listScripts().filter((s) => !opts.project || s.service === opts.project);
    if (items.length === 0) {
      console.log(opts.project
        ? `[exzcli] No scripts registered for "${opts.project}".`
        : '[exzcli] No scripts registered under System/scripts/.');
      return;
    }
    console.log('[exzcli] Scripts:');
    for (const s of items) {
      const meta = [s.device || 'any', s.description].filter(Boolean).join(' | ');
      console.log(`  ${s.service}/${s.file}${meta ? ` — ${meta}` : ''}`);
    }
  });

scriptCmd.command('scan')
  .description('Find stray scripts in Projects/ and System/Archived/ (`.js` report-only)')
  .option('--fix', 'move stray scripts (except .js) into System/scripts/<project>/')
  .action(async (opts) => {
    const found = scripts.scanStrayScripts({ fix: opts.fix });
    if (found.length === 0) {
      console.log('[exzcli] No stray scripts found.');
      return;
    }
    for (const f of found) {
      if (f.moved) console.log(`[exzcli] Moved → ${f.path}`);
      else if (f.skipped) console.log(`[exzcli] Skipped (${f.skipped})`);
      else console.log(`[exzcli] Stray ${f.ext}: ${f.path}`);
    }
  });

// Show resolved workspace root (runs before preAction hook, so check explicitly)
program.option('--root', 'print resolved workspace root and exit');
program.on('option:root', () => {
  const rootErr = checkWorkspaceRoot();
  if (rootErr) {
    console.error(`[exzcli] ${rootErr}`);
    process.exit(1);
  }
  console.log(workspaceRoot());
  process.exit(0);
});

program.parseAsync(process.argv).catch((err) => {
  if (err?.code !== 'commander.helpDisplayed') {
    console.error(`[exzcli] ${err?.message || err}`);
    process.exitCode = 1;
  }
});

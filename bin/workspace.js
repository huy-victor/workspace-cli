#!/usr/bin/env node
// bin/workspace.js — CLI entrypoint
// Guided-form CLI: system retrieves what it can (Date, Device, project list),
// only asks the AI for authored content. Design locked in project.md.

import { Command } from 'commander';
import { device } from '../utils/device.js';
import { workspaceRoot } from '../utils/paths.js';

const program = new Command();

program
  .name('workspace')
  .description('Manage workspace docs (todo/done/log) with guided-form conventions')
  .version('0.1.0');

// Placeholder subcommands — implemented in Phase 3/4.
const phases = () => {
  console.error('[workspace] Phase 3/4 commands not implemented yet (todo/done/log/project/archive).');
  process.exitCode = 1;
};

program.command('todo').description('todo add/complete/remove/list (Phase 3)').action(phases);
program.command('done').description('done add/list (Phase 3)').action(phases);
program.command('log').description('log add/list (Phase 4)').action(phases);
program.command('project').description('project init/list/status (Phase 4)').action(phases);
program.command('archive').description('archive month (Phase 4)').action(phases);

// Fail fast if device not known — guided form requires it.
program.hook('preAction', () => {
  if (device() === 'UNKNOWN') {
    console.error('[workspace] Cannot detect device (COMPUTERNAME missing/unknown).');
    process.exitCode = 1;
    program.exitOverride?.();
    throw new Error('unknown device');
  }
});

// Show resolved workspace root for debugging
program.option('--root', 'print resolved workspace root and exit');
program.on('option:root', () => {
  console.log(workspaceRoot());
  process.exit(0);
});

program.parseAsync(process.argv).catch((err) => {
  if (err?.code !== 'commander.helpDisplayed') {
    console.error(`[workspace] ${err?.message || err}`);
    process.exitCode = 1;
  }
});

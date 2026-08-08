// utils/archive.js — Lazy auto-archive
// Every write to a month file (done/log) first archives older month files.
// Re-export from paths.js to keep a dedicated module per design (todo Phase 2).

export { autoArchive } from './paths.js';

# Workspace CLI

CLI tool `workspace` (Node.js + commander) quản lý tài liệu workspace
(todo/done/work-log) theo mô hình guided-form: hệ thống tự lấy Date/Device/project
list, chỉ hỏi nội dung cần tác giả.

## Dev
- Node v24+, npm
- `npm install` (commander)
- `npm test` — chạy node --test (25 tests)

## Structure
- `bin/workspace.js` — entrypoint (commander; subcommands Phase 3/4 chưa triển khai)
- `utils/paths.js` — workspace root, project path, listProjects, autoArchive
- `utils/date.js` — today/currentMonth/now/timestamp + validators
- `utils/device.js` — COMPUTERNAME → VICTORHUYPC/VICTORHUYDELL/UNKNOWN
- `utils/templates.js` — markdown templates per convention
- `utils/files.js` — read/write, ensureDatedHeadingAndAppend, auto-create
- `utils/archive.js` — re-export autoArchive (lazy auto-archive)
- `test/` — node:test suites

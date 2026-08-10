# Workspace CLI

CLI tool `workspace` (Node.js + commander) quản lý tài liệu workspace
(todo/done/work-log/lessons/projects) theo mô hình guided-form: hệ thống tự lấy
Date/Device/project list, chỉ hỏi nội dung cần tác giả. Kèm menu PowerShell tương
tác (`workspace.ps1`).

## Cài đặt (máy mới, sau khi clone)
- Node v24+, npm
- `npm install` (cài commander — bắt buộc, node_modules không theo git)

## Sử dụng
- **Menu tương tác (khuyến nghị):** double-click `workspace.bat` — chọn project trước,
  rồi todo/done/log/lesson/project/archive bằng phím mũi tên + số. Session nhớ project.
- **Direct mode:** `workspace.bat todo list --project <tên>`
- `workspace.ps1 <lệnh> <tham số>` — chạy trực tiếp qua PowerShell

## Commands
- `todo add <task>` — thêm task; khi file có `## section` sẽ hỏi chọn section (hoặc tạo mới / không section). `--section` tạo section nếu chưa có; `--no-section` ép cuối file.
- `todo sections --project <name>` — liệt kê `## section`
- `todo complete/remove/list`
- `done add <task> --from-todo [--goal/--result/--verification]`
- `log add --done ... --next ... [--notes ...]`
- `project init --name <kebab> [--desc ...]` / `list` / `status [--set ...]`
- `lesson add --title ... [--tags ...] [--context ...] ...` — tạo file lesson theo template, filename kebab-case tự sinh
- `lesson list`
- `archive month [--project]` / `archive all`

## Dev
- `npm test` — chạy node --test (82 tests)

## Structure
- `bin/workspace.js` — entrypoint (commander)
- `workspace.ps1` + `workspace.bat` — menu PowerShell tương tác (self-locating: `$PSScriptRoot` / `%~dp0`)
- `utils/` — paths, date, device, templates, files, archive, todo, done, log, project, lessons, prompt
- `test/` — node:test suites

## Ghi chú
- Workspace root mặc định `P:\Experiment-Zone` (override bằng env `WORKSPACE_ROOT`)
- GitHub handle: `huy-victor` — repo: https://github.com/huy-victor/workspace-cli

# Workspace CLI

CLI tool `workspace` (Node.js + commander) quản lý tài liệu workspace
(todo/done/work-log) theo mô hình guided-form: hệ thống tự lấy Date/Device/project
list, chỉ hỏi nội dung cần tác giả. Kèm menu PowerShell tương tác (`workspace.ps1`).

## Cài đặt (máy mới, sau khi clone)
- Node v24+, npm
- `npm install` (cài commander — bắt buộc, node_modules không theo git)

## Sử dụng
- **Menu tương tác (khuyến nghị):** double-click `workspace.bat` — chọn project trước,
  rồi todo/done/log/project/archive bằng phím mũi tên + số. Session nhớ project.
- **Direct mode:** `workspace.bat todo list --project <tên>`
- `workspace.ps1 <lệnh> <tham số>` — chạy trực tiếp qua PowerShell

## Dev
- `npm test` — chạy node --test (71 tests)

## Structure
- `bin/workspace.js` — entrypoint (commander)
- `workspace.ps1` + `workspace.bat` — menu PowerShell tương tác (self-locating: `$PSScriptRoot` / `%~dp0`)
- `utils/` — paths, date, device, templates, files, archive, todo, done, log, project, prompt
- `test/` — node:test suites

## Ghi chú
- Workspace root mặc định `P:\Experiment-Zone` (override bằng env `WORKSPACE_ROOT`)
- GitHub handle: `huy-victor` — repo: https://github.com/huy-victor/workspace-cli

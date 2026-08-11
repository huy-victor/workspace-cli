# Exzcli

CLI tool `exzcli` (Node.js + commander) quản lý tài liệu workspace Experiment-Zone
(todo/done/work-log/lessons/projects) theo mô hình guided-form: hệ thống tự lấy
Date/Device/project list, chỉ hỏi nội dung cần tác giả. Kèm menu PowerShell tương
tác (`workspace.ps1`).

> Tên package là `exzcli` (unique trên npm) — trước đây là `workspace-cli`, bị
> trùng tên với package của PoliteJS trên registry, nên `npm install -g workspace-cli`
> của tool khác có thể ghi đè link. Đổi tên để tránh xung đột.

## Cài đặt (máy mới, sau khi clone)
- Node v24+, npm
- `npm install` (cài commander — bắt buộc, node_modules không theo git)
- `npm link` (đăng ký lệnh toàn cục `exzcli`; npm global dir đã có trong PATH)

## Sử dụng
- **Menu tương tác (khuyến nghị):** double-click `workspace.bat` — chọn project trước,
  rồi todo/done/log/lesson/project/archive bằng phím mũi tên + số. Session nhớ project.
- **Direct mode:** `workspace.bat todo list --project <tên>`
- `workspace.ps1 <lệnh> <tham số>` — chạy trực tiếp qua PowerShell
- `exzcli <lệnh>` — chạy CLI trực tiếp từ bất kỳ shell nào (sau `npm link`)

## Commands
- `exzcli todo add <task>` — thêm task; khi file có `## section` sẽ hỏi chọn section (hoặc tạo mới / không section). `--section` tạo section nếu chưa có; `--no-section` ép cuối file.
- `exzcli todo sections --project <name>` — liệt kê `## section`
- `exzcli todo complete/remove/list`
- `exzcli done add <task> --from-todo [--goal/--result/--verification]`
- `exzcli log add --done ... --next ... [--notes ...]`
- `exzcli project init --name <kebab> [--desc ...]` / `list` / `status [--set ...]`
- `exzcli lesson add --title ... [--tags ...] [--context ...] ...` — tạo file lesson theo template, filename kebab-case tự sinh
- `exzcli lesson list`
- `exzcli archive month [--project]` / `archive all`

## Dev
- `npm test` — chạy node --test

## Structure
- `bin/workspace.js` — entrypoint (commander)
- `workspace.ps1` + `workspace.bat` — menu PowerShell tương tác (self-locating: `$PSScriptRoot` / `%~dp0`)
- `utils/` — paths, date, device, templates, files, archive, todo, done, log, project, lessons, prompt
- `test/` — node:test suites

## Ghi chú
- Workspace root mặc định `P:\Experiment-Zone` (override bằng env `WORKSPACE_ROOT`)
- GitHub handle: `huy-victor` — repo: https://github.com/huy-victor/workspace-cli

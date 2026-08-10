# workspace.ps1 — Workspace CLI interactive menu (PowerShell)
# Flow: choose project first (arrow keys ↑↓ or type number), then actions.
# Project is remembered for the session (no re-ask until "switch project").

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# ---------- config ----------
# The script lives inside the code repo (workspace-cli/), so $PSScriptRoot
# locates bin/workspace.js on ANY machine (no hardcoded D:/E: by hostname).
$Cli = Join-Path $PSScriptRoot 'bin\workspace.js'
$Computer = $env:COMPUTERNAME

$WorkspaceRoot = $env:WORKSPACE_ROOT
if (-not $WorkspaceRoot) { $WorkspaceRoot = 'P:\Experiment-Zone' }

if (-not (Test-Path $Cli)) {
  Write-Host "Không tìm thấy CLI tại: $Cli" -ForegroundColor Red
  Write-Host 'Kiểm tra đường dẫn hoặc chạy trên máy có code.'
  Read-Host 'Nhấn Enter để thoát'
  exit 1
}

# ---------- session state ----------
$script:Project = $null  # current project for this session

# ---------- helpers ----------
function Get-Projects {
  $dir = Join-Path $WorkspaceRoot 'Projects'
  if (-not (Test-Path $dir)) { return @() }
  Get-ChildItem -Path $dir -Directory | ForEach-Object { $_.Name } | Sort-Object
}

function Invoke-Cli {
  param([string[]]$CliArgs)
  $env:WORKSPACE_ROOT = $WorkspaceRoot
  & node $Cli @CliArgs
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) {
    Write-Host "  (exit code: $LASTEXITCODE)" -ForegroundColor DarkGray
  }
}

# ---------- project picker (arrow keys + number) ----------
# Draw a single list row with/without highlight, at a given console row (absolute).
function Write-Row {
  param([int]$Row, [int]$Index, [string]$Text, [switch]$Highlight)
  $line = "    {0}. {1}" -f $Index, $Text
  if ($Highlight) { $line = "  > {0}. {1}" -f $Index, $Text }
  $width = 120
  try { $width = [Console]::WindowWidth } catch { $width = 120 }
  $padLen = [Math]::Max(0, $width - 1 - $line.Length)
  $padded = $line + (' ' * $padLen)
  try { [Console]::SetCursorPosition(0, $Row) } catch { }
  if ($Highlight) {
    Write-Host $padded -BackgroundColor DarkBlue -ForegroundColor White -NoNewline
  } else {
    Write-Host $padded -NoNewline
  }
}

# Draw the static header (title + hint) once.
function Write-ListHeader {
  param([string]$Title)
  Clear-Host
  Write-Host ''
  Write-Host '  =============================================='
  Write-Host "   $Title"
  Write-Host '   (dùng mũi tên lên/xuống hoặc gõ số, Enter để chọn)'
  Write-Host '  =============================================='
  Write-Host ''
}

function Select-Project {
  param([string]$Title = 'Chon project')
  $projects = Get-Projects
  if ($projects.Count -eq 0) {
    Write-Host 'Không có project nào trong Projects/.' -ForegroundColor Yellow
    return $null
  }
  $idx = 0
  $key = $null
  # header rows: blank(0) + box(1) + title(2) + hint(3) + box(4) + blank(5)
  $listStartRow = 6
  Write-ListHeader -Title $Title
  for ($i = 0; $i -lt $projects.Count; $i++) {
    Write-Row -Row ($listStartRow + $i) -Index ($i + 1) -Text $projects[$i] -Highlight:($i -eq $idx)
  }
  Write-Host ''
  Write-Host '  [ESC] thoát'
  while ($true) {
    $key = [Console]::ReadKey($true)
    if ($key.Key -eq [ConsoleKey]::UpArrow) {
      # unhighlight old, highlight new (redraw only 2 rows → no flicker)
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $projects[$idx]
      $idx = ($idx - 1 + $projects.Count) % $projects.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $projects[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::DownArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $projects[$idx]
      $idx = ($idx + 1) % $projects.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $projects[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::Enter) {
      return $projects[$idx]
    } elseif ($key.Key -eq [ConsoleKey]::Escape) {
      return $null
    } elseif ($key.KeyChar -match '[0-9]') {
      $n = [int]::Parse($key.KeyChar.ToString())
      if ($n -ge 1 -and $n -le $projects.Count) {
        return $projects[$n - 1]
      }
    }
  }
}

# ---------- todo picker (arrow keys + number, like project picker) ----------
# Only unfinished tasks ([ ]) are shown; a finished task needs no re-complete.
function Get-TodoItems {
  param([string]$ProjectName)
  $env:WORKSPACE_ROOT = $WorkspaceRoot
  $out = & node $Cli @('todo', 'list', '--project', $ProjectName) 2>&1
  $items = @()
  foreach ($line in $out) {
    if ($line -match '^  \[ \] (.*)$') { $items += $Matches[1].TrimEnd() }
  }
  return $items
}

function Select-Todo {
  param([string]$ProjectName, [string]$Title = 'Chọn todo')
  $items = Get-TodoItems -ProjectName $ProjectName
  if ($items.Count -eq 0) {
    Write-Host 'Không có todo nào đang chờ.' -ForegroundColor Yellow
    return $null
  }
  $idx = 0
  $key = $null
  # header rows: blank(0) + box(1) + title(2) + hint(3) + box(4) + blank(5)
  $listStartRow = 6
  Write-ListHeader -Title $Title
  for ($i = 0; $i -lt $items.Count; $i++) {
    Write-Row -Row ($listStartRow + $i) -Index ($i + 1) -Text $items[$i] -Highlight:($i -eq $idx)
  }
  Write-Host ''
  Write-Host '  [ESC] hủy'
  while ($true) {
    $key = [Console]::ReadKey($true)
    if ($key.Key -eq [ConsoleKey]::UpArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx]
      $idx = ($idx - 1 + $items.Count) % $items.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::DownArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx]
      $idx = ($idx + 1) % $items.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::Enter) {
      return $items[$idx]
    } elseif ($key.Key -eq [ConsoleKey]::Escape) {
      return $null
    } elseif ($key.KeyChar -match '[0-9]') {
      $n = [int]::Parse($key.KeyChar.ToString())
      if ($n -ge 1 -and $n -le $items.Count) {
        return $items[$n - 1]
      }
    }
  }
}

# ---------- todo section picker (arrow keys + number, like project picker) ----------
# Reads the ## headings from todo.md. Returns a section name, '__new__' (create),
# '__none__' (end of file), or $null (ESC cancel). When the file has no sections,
# returns '__none__' without prompting.
function Select-TodoSection {
  param([string]$ProjectName)
  $env:WORKSPACE_ROOT = $WorkspaceRoot
  $out = & node $Cli @('todo', 'sections', '--project', $ProjectName) 2>&1
  $sections = @()
  foreach ($line in $out) {
    if ($line -match '^\s+\d+\.\s+(.*)$') { $sections += $Matches[1].TrimEnd() }
  }
  if ($sections.Count -eq 0) { return '__none__' }

  $items = @($sections) + @('(mới) Tạo section mới') + @('(cuối) Không section (cuối file)')
  $idx = 0
  $key = $null
  # header rows: blank(0) + box(1) + title(2) + hint(3) + box(4) + blank(5)
  $listStartRow = 6
  Write-ListHeader -Title 'Chọn section cho todo'
  for ($i = 0; $i -lt $items.Count; $i++) {
    Write-Row -Row ($listStartRow + $i) -Index ($i + 1) -Text $items[$i] -Highlight:($i -eq $idx)
  }
  Write-Host ''
  Write-Host '  [ESC] hủy'
  while ($true) {
    $key = [Console]::ReadKey($true)
    if ($key.Key -eq [ConsoleKey]::UpArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx]
      $idx = ($idx - 1 + $items.Count) % $items.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::DownArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx]
      $idx = ($idx + 1) % $items.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $items[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::Enter) {
      if ($idx -lt $sections.Count) { return $sections[$idx] }
      if ($idx -eq $sections.Count) { return '__new__' }
      return '__none__'
    } elseif ($key.Key -eq [ConsoleKey]::Escape) {
      return $null
    } elseif ($key.KeyChar -match '[0-9]') {
      $n = [int]::Parse($key.KeyChar.ToString())
      if ($n -ge 1 -and $n -le $items.Count) {
        if ($n -le $sections.Count) { return $sections[$n - 1] }
        if ($n -eq $sections.Count + 1) { return '__new__' }
        return '__none__'
      }
    }
  }
}

# ---------- main menu ----------
function Show-MainMenu {
  $options = @(
    'Thêm todo',
    'Hoàn thành todo (ghi done)',
    'Xóa todo',
    'Xem todo',
    'Ghi done',
    'Xem done',
    'Ghi work-log',
    'Xem work-log',
    'Ghi lesson',
    'Xem lesson',
    'Đổi project',
    'Tạo project mới',
    'Archive file tháng cũ',
    'Thoát'
  )
  $idx = 0
  # header: blank(0) box(1) title(2) May(3) project(4) box(5) blank(6)
  $listStartRow = 7
  Clear-Host
  Write-Host ''
  Write-Host '  =============================================='
  Write-Host '    Workspace CLI - Trợ lý tài liệu'
  Write-Host "    May: $Computer"
  if ($script:Project) {
    Write-Host "    Project đang dùng: $($script:Project)" -ForegroundColor Green
  } else {
    Write-Host '    Project: (chưa chọn)' -ForegroundColor Yellow
  }
  Write-Host '  =============================================='
  Write-Host ''
  for ($i = 0; $i -lt $options.Count; $i++) {
    Write-Row -Row ($listStartRow + $i) -Index ($i + 1) -Text $options[$i] -Highlight:($i -eq $idx)
  }
  Write-Host ''
  Write-Host '  [ESC] thoát  |  [Enter] chọn  |  mũi tên lên/xuống'

  while ($true) {
    $key = [Console]::ReadKey($true)
    if ($key.Key -eq [ConsoleKey]::UpArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $options[$idx]
      $idx = ($idx - 1 + $options.Count) % $options.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $options[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::DownArrow) {
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $options[$idx]
      $idx = ($idx + 1) % $options.Count
      Write-Row -Row ($listStartRow + $idx) -Index ($idx + 1) -Text $options[$idx] -Highlight
    } elseif ($key.Key -eq [ConsoleKey]::Enter) {
      return ($idx + 1)
    } elseif ($key.Key -eq [ConsoleKey]::Escape) {
      return $options.Count  # Thoát
    } elseif ($key.KeyChar -match '[0-9]') {
      $n = [int]::Parse($key.KeyChar.ToString())
      if ($n -ge 1 -and $n -le $options.Count) {
        return $n
      }
    }
  }
}

# Ensure a project is selected; if none, prompt.
function Ensure-Project {
  if ($script:Project) { return $true }
  $script:Project = Select-Project -Title 'Chọn project để bắt đầu'
  if (-not $script:Project) { return $false }
  Write-Host "Đã chọn project: $($script:Project)" -ForegroundColor Green
  Start-Sleep -Milliseconds 400
  return $true
}

# ---------- function dispatch (defined in workspace-functions.ps1) ----------
# The action handlers are injected via dot-sourcing. Placeholder overridden below.

# ---------- action handlers ----------
# Start-Action clears the screen so prompts/output don't collide with the menu.
function Start-Action {
  Clear-Host
}

# Read a line from the console, char by char.
# ESC → returns $null (cancel). Enter → returns typed text. Backspace supported.
function Read-Line {
  param([string]$Prompt)
  Write-Host $Prompt -NoNewline
  $buf = ''
  while ($true) {
    $key = [Console]::ReadKey($true)
    if ($key.Key -eq [ConsoleKey]::Escape) {
      Write-Host ''
      return $null   # cancelled
    } elseif ($key.Key -eq [ConsoleKey]::Enter) {
      Write-Host ''
      return $buf
    } elseif ($key.Key -eq [ConsoleKey]::Backspace) {
      if ($buf.Length -gt 0) {
        $buf = $buf.Substring(0, $buf.Length - 1)
        Write-Host "`b `b" -NoNewline
      }
    } elseif (-not [char]::IsControl($key.KeyChar)) {
      $buf += $key.KeyChar
      Write-Host $key.KeyChar -NoNewline
    }
  }
}

function Do-TodoAdd {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $task = Read-Line 'Nhập todo: '
  if ($null -eq $task) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($task)) { return }
  $section = Select-TodoSection -ProjectName $script:Project
  if ($null -eq $section) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ($section -eq '__new__') {
    $newName = Read-Line 'Tên section mới: '
    if ($null -eq $newName) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
    if ([string]::IsNullOrWhiteSpace($newName)) { return }
    Invoke-Cli @('todo', 'add', $task, '--section', $newName, '--project', $script:Project)
  } elseif ($section -eq '__none__') {
    Invoke-Cli @('todo', 'add', $task, '--no-section', '--project', $script:Project)
  } else {
    Invoke-Cli @('todo', 'add', $task, '--section', $section, '--project', $script:Project)
  }
  Pause-Menu
}

function Do-TodoComplete {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $task = Select-Todo -ProjectName $script:Project -Title 'Chọn todo đã hoàn thành'
  if ($null -eq $task) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  Write-Host "Todo đã chọn: $task" -ForegroundColor Green
  $goal = Read-Line 'Goal [bỏ trống nếu không có]: '
  if ($null -eq $goal) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $result = Read-Line 'Final result [bỏ trống]: '
  if ($null -eq $result) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $verify = Read-Line 'Verification [bỏ trống]: '
  if ($null -eq $verify) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $cliArgs = @('done', 'add', $task, '--from-todo', '--project', $script:Project)
  if (-not [string]::IsNullOrWhiteSpace($goal)) { $cliArgs += @('--goal', $goal) }
  if (-not [string]::IsNullOrWhiteSpace($result)) { $cliArgs += @('--result', $result) }
  if (-not [string]::IsNullOrWhiteSpace($verify)) { $cliArgs += @('--verification', $verify) }
  Invoke-Cli $cliArgs
  Pause-Menu
}

function Do-TodoRemove {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $task = Read-Line 'Nhập todo cần xóa: '
  if ($null -eq $task) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($task)) { return }
  Invoke-Cli @('todo', 'remove', $task, '--project', $script:Project)
  Pause-Menu
}

function Do-TodoList {
  if (-not (Ensure-Project)) { return }
  Start-Action
  Invoke-Cli @('todo', 'list', '--project', $script:Project)
  Pause-Menu
}

function Do-DoneAdd {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $task = Read-Line 'Nhập task đã xong: '
  if ($null -eq $task) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($task)) { return }
  $goal = Read-Line 'Goal [bỏ trống nếu không có]: '
  if ($null -eq $goal) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $result = Read-Line 'Final result [bỏ trống]: '
  if ($null -eq $result) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $verify = Read-Line 'Verification [bỏ trống]: '
  if ($null -eq $verify) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $cliArgs = @('done', 'add', $task, '--project', $script:Project)
  if (-not [string]::IsNullOrWhiteSpace($goal)) { $cliArgs += @('--goal', $goal) }
  if (-not [string]::IsNullOrWhiteSpace($result)) { $cliArgs += @('--result', $result) }
  if (-not [string]::IsNullOrWhiteSpace($verify)) { $cliArgs += @('--verification', $verify) }
  Invoke-Cli $cliArgs
  Pause-Menu
}

function Do-DoneList {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $month = Read-Line 'Tháng [bỏ trống = tháng này, định dạng YYYY-MM]: '
  if ($null -eq $month) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $args = @('done', 'list', '--project', $script:Project)
  if (-not [string]::IsNullOrWhiteSpace($month)) { $args += @('--month', $month) }
  Invoke-Cli $args
  Pause-Menu
}

function Do-LogAdd {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $done = Read-Line 'Đã làm gì xong: '
  if ($null -eq $done) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($done)) { return }
  $next = Read-Line 'Sắp làm gì tiếp: '
  if ($null -eq $next) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($next)) { return }
  $notes = Read-Line 'Ghi chú [bỏ trống]: '
  if ($null -eq $notes) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $args = @('log', 'add', '--done', $done, '--next', $next, '--project', $script:Project)
  if (-not [string]::IsNullOrWhiteSpace($notes)) { $args += @('--notes', $notes) }
  Invoke-Cli $args
  Pause-Menu
}

function Do-LogList {
  if (-not (Ensure-Project)) { return }
  Start-Action
  $month = Read-Line 'Tháng [bỏ trống = tháng này, định dạng YYYY-MM]: '
  if ($null -eq $month) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $args = @('log', 'list', '--project', $script:Project)
  if (-not [string]::IsNullOrWhiteSpace($month)) { $args += @('--month', $month) }
  Invoke-Cli $args
  Pause-Menu
}

function Do-SwitchProject {
  Start-Action
  $script:Project = Select-Project -Title 'Chọn project khác'
  if ($script:Project) {
    Write-Host "Đã đổi sang project: $($script:Project)" -ForegroundColor Green
    Start-Sleep -Milliseconds 400
  }
}

function Do-ProjectList {
  Invoke-Cli @('project', 'list')
  Pause-Menu
}

function Do-ProjectInit {
  Start-Action
  $name = Read-Line 'Tên project mới (kebab-case, ví dụ: my-new-proj): '
  if ($null -eq $name) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($name)) { return }
  $desc = Read-Line 'Mô tả [bỏ trống]: '
  if ($null -eq $desc) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $args = @('project', 'init', '--name', $name)
  if (-not [string]::IsNullOrWhiteSpace($desc)) { $args += @('--desc', $desc) }
  Invoke-Cli $args
  Pause-Menu
}

function Do-Archive {
  Start-Action
  $choice = Read-Line 'Archive 1 project (gõ tên) hoặc all: '
  if ($null -eq $choice) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($choice)) { return }
  if ($choice.Trim() -ieq 'all') {
    Invoke-Cli @('archive', 'all')
  } else {
    Invoke-Cli @('archive', 'month', '--project', $choice.Trim())
  }
  Pause-Menu
}

function Do-LessonAdd {
  Start-Action
  $title = Read-Line 'Tên lesson (title): '
  if ($null -eq $title) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  if ([string]::IsNullOrWhiteSpace($title)) { return }
  $tags = Read-Line 'Tags (phân tách phẩy) [bỏ trống]: '
  if ($null -eq $tags) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $context = Read-Line 'Context [bỏ trống]: '
  if ($null -eq $context) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $symptom = Read-Line 'Symptom [bỏ trống]: '
  if ($null -eq $symptom) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $wrong = Read-Line 'Wrong Assumption [bỏ trống]: '
  if ($null -eq $wrong) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $cause = Read-Line 'Root Cause [bỏ trống]: '
  if ($null -eq $cause) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $fix = Read-Line 'Fix [bỏ trống]: '
  if ($null -eq $fix) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $verify = Read-Line 'Verification [bỏ trống]: '
  if ($null -eq $verify) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $prevent = Read-Line 'Prevention [bỏ trống]: '
  if ($null -eq $prevent) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $checklist = Read-Line 'Debug Checklist (phân tách phẩy) [bỏ trống]: '
  if ($null -eq $checklist) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }
  $related = Read-Line 'Related Files (phân tách phẩy) [bỏ trống]: '
  if ($null -eq $related) { Write-Host 'Đã hủy.' -ForegroundColor Yellow; return }

  $args = @('lesson', 'add', '--title', $title)
  if (-not [string]::IsNullOrWhiteSpace($tags)) { $args += @('--tags', $tags) }
  if (-not [string]::IsNullOrWhiteSpace($context)) { $args += @('--context', $context) }
  if (-not [string]::IsNullOrWhiteSpace($symptom)) { $args += @('--symptom', $symptom) }
  if (-not [string]::IsNullOrWhiteSpace($wrong)) { $args += @('--wrong-assumption', $wrong) }
  if (-not [string]::IsNullOrWhiteSpace($cause)) { $args += @('--root-cause', $cause) }
  if (-not [string]::IsNullOrWhiteSpace($fix)) { $args += @('--fix', $fix) }
  if (-not [string]::IsNullOrWhiteSpace($verify)) { $args += @('--verification', $verify) }
  if (-not [string]::IsNullOrWhiteSpace($prevent)) { $args += @('--prevention', $prevent) }
  if (-not [string]::IsNullOrWhiteSpace($checklist)) { $args += @('--debug-checklist', $checklist) }
  if (-not [string]::IsNullOrWhiteSpace($related)) { $args += @('--related-files', $related) }
  Invoke-Cli $args
  Pause-Menu
}

function Do-LessonList {
  Start-Action
  Invoke-Cli @('lesson', 'list')
  Pause-Menu
}

function Pause-Menu {
  Write-Host ''
  Write-Host 'Nhấn Enter để quay lại menu......' -ForegroundColor DarkGray
  $null = Read-Line ' '   # ESC also returns to menu (Read-Line returns null → ignored)
}

# ---------- main loop ----------
# Direct mode: workspace.ps1 <cmd> <args...> → run once and exit.
# Test mode: workspace.ps1 -TestOnly → load functions without entering menu (for unit checks).
$scriptArgs = @()
if ($args.Count -gt 0 -and $args[0] -eq 'TESTONLY') {
  # just load; caller dot-sources
} else {
  $scriptArgs = $args
}
function Main {
  if ($scriptArgs.Count -gt 0) {
    Invoke-Cli $scriptArgs
    exit $LASTEXITCODE
  }

  # Choose project FIRST (required for todo/done/log).
  # ESC at this screen → exit entirely.
  $script:Project = Select-Project -Title 'Chọn project để bắt đầu'
  if (-not $script:Project) {
    Write-Host 'Chưa chọn project. Tạm biệt!' -ForegroundColor Yellow
    exit 0
  }
  Write-Host "Đã chọn project: $($script:Project)" -ForegroundColor Green
  Start-Sleep -Milliseconds 500

  while ($true) {
    $choice = Show-MainMenu
    switch ($choice) {
      1 { Do-TodoAdd }
      2 { Do-TodoComplete }
      3 { Do-TodoRemove }
      4 { Do-TodoList }
      5 { Do-DoneAdd }
      6 { Do-DoneList }
      7 { Do-LogAdd }
      8 { Do-LogList }
      9 { Do-LessonAdd }
      10 { Do-LessonList }
      11 { Do-SwitchProject }
      12 { Do-ProjectInit }
      13 { Do-Archive }
      14 { Write-Host 'Tạm biệt!'; break }
    }
  }
}

if (-not ($args.Count -gt 0 -and $args[0] -eq 'TESTONLY')) {
  Main
}


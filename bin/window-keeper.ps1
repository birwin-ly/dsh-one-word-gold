<#
.SYNOPSIS
  Window geometry memory for the DSH desktop window (OneWordGold plugin).

.DESCRIPTION
  The Electron main process lives inside app.asar, hard-codes 1280x820 and has
  no persistence, and the DSH host plugin cannot reach Electron's BrowserWindow,
  so the geometry is remembered from outside through the Win32 API.

  Design notes, each of which fixes something the first version got wrong:

  * Hidden first frame. The app creates the main window hidden
    (`createWindow(appPreload, false, true)`) and only calls show() after the
    renderer navigated. The window is therefore located with EnumWindows - which,
    unlike Process.MainWindowHandle, also returns windows that are not visible
    yet - and positioned while it is still hidden, so the user never sees the
    1280x820 default nor a jump to the remembered rectangle.

  * Per display, not per DPI. The state key is the monitor device name
    (`\\.\DISPLAY1`), which survives a scaling change; geometry is stored with
    the DPI it was captured at and rescaled when the monitor's scaling differs.

  * Unplugged screen. A remembered entry whose monitor is gone is never applied
    blindly: the keeper falls back to the monitor the window is on, then to the
    last used monitor, then to the primary one, and clamps everything into the
    current work area, so the window can never open off-screen.

  * Snap and maximize are distinct states, recomputed from the CURRENT work
    area on restore, so a snapped window still fills half of a smaller screen.

  * Crash safety. State writes go through a temp file plus a .bak copy, so a
    process killed mid-write never leaves unparsable JSON behind.

  Geometry rules live in ./window-geometry.ps1 (pure functions, unit tested via
  -SelfTest); this file only talks to Win32.

.PARAMETER State
  Path of the JSON state file. Defaults to %USERPROFILE%\.dsh\one-word-gold\window.json

.PARAMETER PidFile
  Path of the single-instance pid file.

.PARAMETER Probe
  Print the monitor layout and the app's top-level windows, then exit. Read-only.

.PARAMETER SelfTest
  Run the geometry unit tests, then exit. Needs no window and no compile step.

.PARAMETER Move
  "x,y,width,height" - move the visible app frame and exit. Used by the host
  diagnostics route to prove the save path end to end.
#>
param(
  [Parameter(Mandatory = $false)][string]$State = "",
  [Parameter(Mandatory = $false)][string]$PidFile = "",
  [Parameter(Mandatory = $false)][switch]$Probe,
  [Parameter(Mandatory = $false)][switch]$SelfTest,
  [Parameter(Mandatory = $false)][string]$Move = "",
  # Diagnostic only: `-Window maximize` / `-Window restore` drives the frame the
  # same way a user would, so the snap/maximized detection can be exercised on a
  # machine whose monitors cannot be unplugged mid-test.
  [Parameter(Mandatory = $false)][string]$Window = "",
  # Diagnostic only: sample the running keeper's CPU and memory from outside.
  # A sandboxed shell cannot see the keeper's process at all, so the numbers
  # have to be taken by a process the app spawns.
  [Parameter(Mandatory = $false)][switch]$Metrics,
  [Parameter(Mandatory = $false)][int]$Seconds = 30
)

$ErrorActionPreference = 'Stop'

# ------------------------------------------------------------- geometry ----

$geometryPath = Join-Path $PSScriptRoot 'window-geometry.ps1'
if (-not (Test-Path -LiteralPath $geometryPath)) { throw "missing window-geometry.ps1 next to the keeper" }
. $geometryPath

if ($SelfTest) {
  $failures = Test-WindowGeometry
  Write-Host ''
  if ($failures -eq 0) { Write-Host 'ALL PASS'; exit 0 }
  Write-Host ("{0} FAILED" -f $failures)
  exit 1
}

# ---------------------------------------------------------------- paths ----

if ([string]::IsNullOrWhiteSpace($State)) { $State = Join-Path $env:USERPROFILE '.dsh\one-word-gold\window.json' }
if ([string]::IsNullOrWhiteSpace($PidFile)) { $PidFile = Join-Path $env:USERPROFILE '.dsh\one-word-gold\window.pid' }
$baseDir = Split-Path -Parent $State
if (-not (Test-Path -LiteralPath $baseDir)) { New-Item -ItemType Directory -Path $baseDir -Force | Out-Null }

# Uninstall marker. The plugin writes this file when it is removed and deletes it
# when it is applied again. A task that some stale host re-registers after the
# removal must not start moving windows, so the keeper refuses to run at all.
# Checked before Add-Type: an off keeper must not compile anything, and the log
# line is written directly because Write-KeeperLog is defined further down.
$offMarker = Join-Path $baseDir 'keeper.off'
if (Test-Path -LiteralPath $offMarker) {
  try {
    Add-Content -LiteralPath (Join-Path $baseDir 'keeper.log') `
      -Value ("{0} off-marker present, exiting" -f (Get-Date -Format o)) -Encoding UTF8
  } catch {
    # the marker is what matters; a failed log line must not keep it alive
  }
  exit 0
}

$PROCESS_NAME = 'DeepSeek'
# Measured on this machine: the app does not report itself as `DeepSeek`. Its
# ProcessName is `DeepSeek` (16 chars, the image is `DeepSeek.exe`), so an
# exact -Name / -eq match finds nothing and the keeper would sit in its idle
# branch forever. Match the prefix instead and treat every hit as the app: the
# main frame and the renderer/GPU helpers all carry the same prefix, and the
# window ranking below is what actually picks the frame.
$PROCESS_PATTERN = 'DeepSeek*'
# Electron names its top-level frame `Chrome_WidgetWin_1` and its utility
# windows `Chrome_WidgetWin_0` - but which index the main window gets is not
# stable across builds (measured on this machine: the real frame is _0 and the
# 160x28 tray helper is _1), so match the family and let style + size decide.
$MAIN_CLASS_PATTERN = 'Chrome_WidgetWin_*'
$SWP_NOZORDER = 0x0004
$SWP_NOACTIVATE = 0x0010
$SW_SHOWMAXIMIZED = 3

# ------------------------------------------------------------- win32 ------

if (-not ('DshWin' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class DshWin {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct MONITORINFOEX {
    public int cbSize;
    public RECT rcMonitor;
    public RECT rcWork;
    public uint dwFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szDevice;
  }
  [StructLayout(LayoutKind.Sequential)] public struct WINDOWPLACEMENT {
    public int length; public int flags; public int showCmd;
    public POINT ptMinPosition; public POINT ptMaxPosition; public RECT rcNormalPosition;
  }
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc proc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder name, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int max);
  [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int index);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromPoint(POINT pt, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFOEX info);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetWindowPlacement(IntPtr hWnd, ref WINDOWPLACEMENT placement);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
  [DllImport("shcore.dll")] public static extern int GetDpiForMonitor(IntPtr hMonitor, int dpiType, out uint dpiX, out uint dpiY);
}
'@ -ErrorAction Stop
}

# PerMonitorV2 awareness: every coordinate below is a physical pixel, so a 150%
# display and a 100% display are never mixed up.
try { [DshWin]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null } catch { }

# ------------------------------------------------------------ helpers -----

function Write-KeeperLog([string]$message) {
  try {
    $log = Join-Path $baseDir 'keeper.log'
    if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 512KB) {
      # Keep the log bounded; the keeper runs for the whole session.
      Move-Item -LiteralPath $log -Destination "$log.1" -Force
    }
    Add-Content -LiteralPath $log -Value ("{0:o} {1}" -f (Get-Date), $message) -Encoding UTF8
  } catch { }
}

function Read-KeeperState {
  foreach ($candidate in @($State, "$State.bak")) {
    if (-not (Test-Path -LiteralPath $candidate)) { continue }
    try {
      $text = Get-Content -Raw -LiteralPath $candidate
      if ([string]::IsNullOrWhiteSpace($text)) { continue }
      return ($text | ConvertFrom-Json)
    } catch { }
  }
  return $null
}

function Write-KeeperState($obj) {
  $json = $obj | ConvertTo-Json -Depth 8
  $tmp = "$State.tmp"
  # Temp file + replace: a crash between the two writes leaves the previous
  # state intact, and .bak survives a torn replace.
  Set-Content -LiteralPath $tmp -Value $json -Encoding UTF8
  Move-Item -LiteralPath $tmp -Destination $State -Force
  Copy-Item -LiteralPath $State -Destination "$State.bak" -Force
}

function Get-MonitorInfoFromHandle([IntPtr]$mon) {
  $mi = New-Object DshWin+MONITORINFOEX
  $mi.cbSize = [Runtime.InteropServices.Marshal]::SizeOf([type][DshWin+MONITORINFOEX])
  $mi.szDevice = ''
  $ok = [DshWin]::GetMonitorInfo($mon, [ref]$mi)
  $dpi = 96
  try {
    $dx = 0; $dy = 0
    if ([DshWin]::GetDpiForMonitor($mon, 0, [ref]$dx, [ref]$dy) -eq 0 -and $dx -gt 0) { $dpi = [int]$dx }
  } catch { }
  $device = ''
  if ($ok -and -not [string]::IsNullOrWhiteSpace($mi.szDevice)) { $device = $mi.szDevice.Trim() }
  if ([string]::IsNullOrWhiteSpace($device)) {
    # Device names are not available on every build; the monitor origin is the
    # next best identity (unique within one arrangement).
    $device = ('M{0}x{1}' -f $mi.rcMonitor.Left, $mi.rcMonitor.Top)
  }
  return [pscustomobject]@{
    Key        = $device
    Left       = [int]$mi.rcMonitor.Left
    Top        = [int]$mi.rcMonitor.Top
    Right      = [int]$mi.rcMonitor.Right
    Bottom     = [int]$mi.rcMonitor.Bottom
    WorkLeft   = [int]$mi.rcWork.Left
    WorkTop    = [int]$mi.rcWork.Top
    WorkRight  = [int]$mi.rcWork.Right
    WorkBottom = [int]$mi.rcWork.Bottom
    Dpi        = $dpi
    Primary    = (($mi.dwFlags -band 1) -eq 1)
  }
}

function Get-MonitorInfoFor([IntPtr]$hWnd) {
  # MONITOR_DEFAULTTONEAREST: always yields a monitor, even mid-transition.
  return (Get-MonitorInfoFromHandle ([DshWin]::MonitorFromWindow($hWnd, 2)))
}

function Get-PrimaryMonitor {
  $pt = New-Object DshWin+POINT
  $pt.X = 0; $pt.Y = 0
  return (Get-MonitorInfoFromHandle ([DshWin]::MonitorFromPoint($pt, 1)))
}

function Get-WorkRect($monitor) {
  return @($monitor.WorkLeft, $monitor.WorkTop, $monitor.WorkRight, $monitor.WorkBottom)
}

<#
  Every top-level window of the process, hidden ones included.

  Process.MainWindowHandle only reports a *visible* window, and the DSH main
  window is hidden while the renderer loads - the whole point of this walk.
#>
function Get-AppProcesses {
  # One cheap enumeration, then a prefix match. `-Name` cannot be used: the
  # reported name is not exactly `DeepSeek` (see $PROCESS_PATTERN).
  return @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like $PROCESS_PATTERN })
}

<#
  Cheap "has a Chromium frame appeared yet" probe.

  Two FindWindow calls and nothing else. Enumerating processes costs ~7 ms and
  resolving a pid to a Process object costs ~12 ms, so both are too expensive to
  poll at 100 ms; a bare FindWindow is a fraction of a millisecond. The probe is
  only a hint - the caller still scans the processes before it believes it - and
  it is what lets the keeper reach the frame while it is still hidden, i.e.
  before the first paint.
#>
function Test-ChromiumWindowPresent {
  return (([DshWin]::FindWindow('Chrome_WidgetWin_1', '')) -ne [IntPtr]::Zero) -or
         (([DshWin]::FindWindow('Chrome_WidgetWin_0', '')) -ne [IntPtr]::Zero)
}

function Get-MainWindowCandidates([int[]]$processIds) {  $script:enumPids = @{}
  foreach ($p in $processIds) { $script:enumPids[[int]$p] = $true }
  $script:enumFound = New-Object System.Collections.ArrayList
  $script:enumProbe = $null
  $callback = [DshWin+EnumWindowsProc] {
    param([IntPtr]$hWnd, [IntPtr]$lParam)
    try {
      $owner = 0
      [void][DshWin]::GetWindowThreadProcessId($hWnd, [ref]$owner)
      if (-not $script:enumPids.ContainsKey([int]$owner)) { return $true }
      $sb = New-Object System.Text.StringBuilder 256
      [void][DshWin]::GetClassName($hWnd, $sb, 256)
      $class = $sb.ToString()
      $rect = New-Object DshWin+RECT
      $hasRect = [DshWin]::GetWindowRect($hWnd, [ref]$rect)
      $w = if ($hasRect) { $rect.Right - $rect.Left } else { 0 }
      $h = if ($hasRect) { $rect.Bottom - $rect.Top } else { 0 }
      $style = [int64][DshWin]::GetWindowLongPtr($hWnd, -16)
      # WS_EX_TOOLWINDOW marks Electron's offscreen/thumbnail helpers. They can
      # carry the remembered size, but they are never the frame the user sees,
      # so restoring onto one silently loses the geometry (measured: the hidden
      # helper held 1355x1275 while the visible frame stayed at the app default).
      $exStyle = [int64][DshWin]::GetWindowLongPtr($hWnd, -20)
      $tool = (($exStyle -band 0x00000080) -ne 0)
      # Windows parks hidden helper windows at -32000,-32000; a frame there is
      # not something the user can ever see, so it is not the main window.
      $parked = ($rect.Left -le -30000) -or ($rect.Top -le -30000)
      # Only a real top-level application frame counts: the tray and utility
      # windows Electron creates are not resizable and are far smaller.
      if ($class -like $MAIN_CLASS_PATTERN -and -not $parked -and -not $tool -and (($style -band 0x00040000) -ne 0) -and $w -ge 400 -and $h -ge 300) {
        $title = New-Object System.Text.StringBuilder 512
        [void][DshWin]::GetWindowText($hWnd, $title, 512)
        [void]$script:enumFound.Add([pscustomobject]@{
          Handle  = $hWnd
          Pid     = [int]$owner
          Width   = $w
          Height  = $h
          Visible = [DshWin]::IsWindowVisible($hWnd)
          # The app sets its frame title to the workspace path; Electron's
          # offscreen helper windows carry an empty title. Used only to rank.
          Titled  = $title.Length -gt 0
          Primary = ($class -eq 'Chrome_WidgetWin_1')
          Area    = ($w * $h)
        })
      }
    } catch { }
    return $true
  }
  [void][DshWin]::EnumWindows($callback, [IntPtr]::Zero)
  return $script:enumFound
}

# --------------------------------------------------------------- probe ----

if ($Probe) {
  $primary = Get-PrimaryMonitor
  Write-Host ("probe-window present={0} hwnd=0x{1:X}" -f (Test-ChromiumWindowPresent), [int64][DshWin]::FindWindow('Chrome_WidgetWin_1', ''))
  Write-Host ("primary  {0} {1},{2} {3}x{4} work={5},{6}-{7},{8} dpi={9}" -f `
    $primary.Key, $primary.Left, $primary.Top, ($primary.Right - $primary.Left), ($primary.Bottom - $primary.Top), `
    $primary.WorkLeft, $primary.WorkTop, $primary.WorkRight, $primary.WorkBottom, $primary.Dpi)
  $procs = Get-AppProcesses
  Write-Host ("processes {0}" -f $procs.Count)
  foreach ($p in $procs) {
    Write-Host ("pid={0} start={1:HH:mm:ss} mainHandle={2}" -f $p.Id, $p.StartTime, $p.MainWindowHandle)
    foreach ($c in (Get-MainWindowCandidates @([int]$p.Id))) {
      $mon = Get-MonitorInfoFor $c.Handle
      Write-Host ("  hwnd=0x{0:X} visible={1} {2}x{3} monitor={4} dpi={5}" -f `
        [int64]$c.Handle, $c.Visible, $c.Width, $c.Height, $mon.Key, $mon.Dpi)
    }
  }
  $stateObj = Read-KeeperState
  Write-Host ("state {0}" -f $(if ($null -eq $stateObj) { '(none)' } else { ($stateObj | ConvertTo-Json -Depth 8 -Compress) }))
  exit 0
}

# ---------------------------------------------------------------- move -----

if (-not [string]::IsNullOrWhiteSpace($Move)) {
  $parts = @($Move -split ',') | ForEach-Object { [int]$_.Trim() }
  if ($parts.Count -ne 4) { Write-Host 'usage: -Move x,y,width,height'; exit 2 }
  $procs = Get-AppProcesses
  $candidates = Get-MainWindowCandidates ([int[]]@($procs | ForEach-Object { [int]$_.Id }))
  $target = $candidates |
    Sort-Object @{ Expression = { [int]$_.Visible }; Descending = $true },
                @{ Expression = { [int]$_.Titled }; Descending = $true },
                @{ Expression = 'Area'; Descending = $true } |
    Select-Object -First 1
  if ($null -eq $target) { Write-Host 'no window'; exit 1 }
  $ok = [DshWin]::SetWindowPos([IntPtr]$target.Handle, [IntPtr]::Zero, $parts[0], $parts[1], $parts[2], $parts[3], ($SWP_NOZORDER -bor $SWP_NOACTIVATE))
  Write-Host ("moved hwnd=0x{0:X} ok={1} to={2},{3} {4}x{5}" -f [int64]$target.Handle, $ok, $parts[0], $parts[1], $parts[2], $parts[3])
  exit 0
}

# ---------------------------------------------------------------- window ---

if (-not [string]::IsNullOrWhiteSpace($Window)) {
  $action = $Window.Trim().ToLowerInvariant()
  $procs = Get-AppProcesses
  $candidates = Get-MainWindowCandidates ([int[]]@($procs | ForEach-Object { [int]$_.Id }))
  $target = $candidates |
    Sort-Object @{ Expression = { [int]$_.Visible }; Descending = $true },
                @{ Expression = { [int]$_.Titled }; Descending = $true },
                @{ Expression = 'Area'; Descending = $true } |
    Select-Object -First 1
  if ($null -eq $target) { Write-Host 'no window'; exit 1 }
  switch ($action) {
    'maximize' { [void][DshWin]::ShowWindow([IntPtr]$target.Handle, $SW_SHOWMAXIMIZED) }
    'restore' { [void][DshWin]::ShowWindow([IntPtr]$target.Handle, 9) }  # SW_RESTORE
    'minimize' { [void][DshWin]::ShowWindow([IntPtr]$target.Handle, 6) } # SW_MINIMIZE
    default { Write-Host 'usage: -Window maximize|restore|minimize'; exit 2 }
  }
  Start-Sleep -Milliseconds 250
  $rect = New-Object DshWin+RECT
  [void][DshWin]::GetWindowRect([IntPtr]$target.Handle, [ref]$rect)
  $zoomed = [DshWin]::IsZoomed([IntPtr]$target.Handle)
  Write-Host ("window hwnd=0x{0:X} action={1} zoomed={2} rect={3},{4} {5}x{6}" -f `
    [int64]$target.Handle, $action, $zoomed, $rect.Left, $rect.Top, ($rect.Right - $rect.Left), ($rect.Bottom - $rect.Top))
  exit 0
}

# --------------------------------------------------------------- metrics ---

if ($Metrics) {
  $target = 0
  try { $target = [int](Get-Content -Raw -LiteralPath $PidFile).Trim() } catch { $target = 0 }
  if ($target -le 0) { Write-Host 'no keeper pid'; exit 1 }
  $proc = Get-Process -Id $target -ErrorAction SilentlyContinue
  if ($null -eq $proc) { Write-Host ("keeper pid={0} not running" -f $target); exit 1 }
  $cpu0 = $proc.TotalProcessorTime.TotalMilliseconds
  $ws0 = $proc.WorkingSet64
  $span = [Math]::Max(1, $Seconds)
  Start-Sleep -Seconds $span
  $proc.Refresh()
  $cpu1 = $proc.TotalProcessorTime.TotalMilliseconds
  $ws1 = $proc.WorkingSet64
  $delta = $cpu1 - $cpu0
  Write-Host ("keeper pid={0} window={1}s cpu_ms={2:N0}->{3:N0} delta={4:N0} pct_one_core={5:N3} ws_mb={6:N1}->{7:N1} private_mb={8:N1} threads={9} handles={10}" -f `
    $target, $span, $cpu0, $cpu1, $delta, ($delta / ($span * 10)), ($ws0 / 1MB), ($ws1 / 1MB), ($proc.PrivateMemorySize64 / 1MB), $proc.Threads.Count, $proc.HandleCount)
  # What the idle loop costs per probe, so the 100 ms interval can be judged
  # instead of guessed.
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  for ($i = 0; $i -lt 100; $i++) { [void](Test-ChromiumWindowPresent) }
  $sw.Stop()
  $probeMs = $sw.Elapsed.TotalMilliseconds / 100
  $sw.Restart()
  for ($i = 0; $i -lt 20; $i++) { [void](Get-AppProcesses) }
  $sw.Stop()
  $scanMs = $sw.Elapsed.TotalMilliseconds / 20
  Write-Host ("cost probe_ms={0:N3} scan_ms={1:N3} idle_cpu_est_pct={2:N3}" -f $probeMs, $scanMs, ($probeMs / 10))
  exit 0
}

# ------------------------------------------------------- single instance --

# Matching command lines is unreliable (the host, a shell or a diagnostic command
# can all mention this script's name), so trust only a live PowerShell process.
# Both hosts count: Windows PowerShell reports `powershell`, PowerShell 7
# reports `pwsh`, and a keeper started by either must block a second one.
if (Test-Path -LiteralPath $PidFile) {
  $previous = 0
  try { $previous = [int](Get-Content -Raw -LiteralPath $PidFile).Trim() } catch { $previous = 0 }
  if ($previous -gt 0 -and $previous -ne $PID) {
    $alive = Get-Process -Id $previous -ErrorAction SilentlyContinue
    if ($null -ne $alive -and @('powershell', 'pwsh') -contains $alive.ProcessName) { exit 0 }
  }
}
Set-Content -LiteralPath $PidFile -Value $PID -Encoding ASCII
# Leave no stale pid behind on any exit path: a dead pid would make the next
# launch believe a keeper is running and skip the window restore entirely.

try {
  $restoredFor = -1
  $pendingMaximize = [IntPtr]::Zero
  $lastSave = [DateTime]::MinValue
  $lastLoggedKey = ''
  $targetPid = 0
  $seenProcessAt = [DateTime]::MinValue
  # Steady state keeps the frame it already found: a full process + window
  # enumeration costs ~30 ms in PowerShell, which at 3 Hz is 10% of a core.
  $knownHandle = [IntPtr]::Zero
  $knownPid = 0
  $frameVisible = $false
  $cachedState = $null
  $lastSig = ''
  # The first frame is often a hidden helper; the app shows the real one a
  # moment later. Keep the resolved geometry around and, for a short window
  # after the restore, move it onto whichever window actually becomes visible.
  $correctUntil = [DateTime]::MinValue
  $resolvedEntry = $null
  $resolvedMonitor = $null

  # 15 ms polling exists only to catch the window while it is still hidden. A
  # process that stays windowless (closed to the tray, still booting) would
  # otherwise spin at 60 Hz for the rest of the session, so the burst is bounded
  # and the steady state stays cheap on a low-end machine.
  $FAST_MS = 15
  $BURST_MS = 25000
  $HANDLE_MS = 250
  # Idle probe interval. A FindWindow call is microseconds, so 100 ms costs
  # nothing and buys the window between "frame created (hidden)" and "frame
  # shown", which is when the remembered geometry has to be applied.
  $IDLE_MS = 100
  $probeMisses = 0
  $SAVE_MS = 500
  $TICK_MS = 120
  # Steady state: the frame is in place and only needs to notice a drag. 600 ms
  # is still faster than a human lets go of the title bar, and it keeps the
  # keeper at a couple of cheap Win32 calls per tick.
  $STEADY_MS = 600

  Write-KeeperLog ("start pid={0} state={1}" -f $PID, $State)

  while ($true) {
    try {
      # Fast path: the frame we already located is still a live window of a
      # live process. Two cheap calls instead of enumerating every process and
      # every top-level window.
      if ($knownHandle -ne [IntPtr]::Zero) {
        $stillThere = [DshWin]::IsWindow($knownHandle)
        if ($stillThere) {
          try { [void][System.Diagnostics.Process]::GetProcessById($knownPid) } catch { $stillThere = $false }
        }
        if (-not $stillThere) {
          $knownHandle = [IntPtr]::Zero
          $knownPid = 0
          $cachedState = $null
          $lastSig = ''
        }
      }

      if ($knownHandle -eq [IntPtr]::Zero) {
        # The app is closed most of the time. Probe for its window with one
        # FindWindow call every 100 ms so the keeper notices the frame the moment
        # it is created, while it is still hidden - that is the only moment the
        # geometry can be applied before the first paint. Every twentieth miss
        # falls back to the full process scan, so a build that names its frame
        # differently is still found within ~2 s.
        if (-not (Test-ChromiumWindowPresent)) {
          $probeMisses += 1
          if ($probeMisses -lt 20) {
            Start-Sleep -Milliseconds $IDLE_MS
            continue
          }
          $probeMisses = 0
        }
        $all = Get-AppProcesses
        if ($all.Count -eq 0) {
          # No window of ours: either the probe was fooled by another Chromium
          # app or the process is still booting. Scan once a second, not ten
          # times, so a browser sitting in the background costs nothing.
          $restoredFor = -1
          $targetPid = 0
          $lastLoggedKey = ''
          Start-Sleep -Milliseconds 1000
          continue
        }

        # The burst window starts when the app first shows up. Keying it on one
        # pid would restart the burst every time a renderer spawns, which is the
        # opposite of what the timing is for (catching the hidden first frame).
        if ($targetPid -eq 0) { $seenProcessAt = Get-Date }

        # Look at every app process at once: the main frame is not necessarily
        # the newest one (renderers and the GPU helper start later than the
        # browser process), so ranking the windows is the only reliable pick.
        $candidates = Get-MainWindowCandidates ([int[]]@($all | ForEach-Object { [int]$_.Id }))
        if ($candidates.Count -eq 0) {
          $bursting = ((Get-Date) - $seenProcessAt).TotalMilliseconds -lt $BURST_MS
          Start-Sleep -Milliseconds ($(if ($bursting) { $FAST_MS } else { $HANDLE_MS }))
          continue
        }
        # Rank by what the user can actually see, not by the window class: the
        # `_0`/`_1` index is not stable across builds, and a hidden helper can
        # be both larger and titled. Visible first, then a titled frame, then
        # area, and only then the class as a weak tiebreak.
        $target = $candidates |
          Sort-Object @{ Expression = { [int]$_.Visible }; Descending = $true },
                      @{ Expression = { [int]$_.Titled }; Descending = $true },
                      @{ Expression = 'Area'; Descending = $true },
                      @{ Expression = { [int]$_.Primary }; Descending = $true } |
          Select-Object -First 1
        $knownHandle = [IntPtr]$target.Handle
        $knownPid = [int]$target.Pid
        $frameVisible = [bool]$target.Visible
        $targetPid = $knownPid
        # A newly found frame always needs its geometry applied once.
        $restoredFor = -1
        # The state file is read here (once per frame) and kept in memory: the
        # old loop re-read and re-parsed the JSON on every save tick.
        $cachedState = Read-KeeperState
      }

      $hWnd = $knownHandle
      $targetPid = $knownPid

      if ($restoredFor -ne $targetPid) {
        $monitor = Get-MonitorInfoFor $hWnd
        $primaryKey = (Get-PrimaryMonitor).Key
        $stateObj = $cachedState
        $entry = Select-Entry $stateObj $monitor.Key $primaryKey
        if ($null -ne $entry) {
          $rect = Resolve-Rect $entry $monitor
          $hidden = -not $frameVisible
          $resolvedEntry = $entry
          $resolvedMonitor = $monitor
          # Give the app 15 s to reveal its real frame, then stop correcting.
          # The pass ends on the first visible frame, so a normal start costs a
          # handful of cheap iterations; the long limit only covers a cold boot.
          $correctUntil = (Get-Date).AddMilliseconds(15000)
          # SWP_NOZORDER|SWP_NOACTIVATE: never steal focus from the user.
          [void][DshWin]::SetWindowPos($hWnd, [IntPtr]::Zero, [int]$rect[0], [int]$rect[1], [int]$rect[2], [int]$rect[3], ($SWP_NOZORDER -bor $SWP_NOACTIVATE))
          $kind = 'normal'
          if ($null -ne $entry.PSObject.Properties['state']) { $kind = [string]$entry.state }
          if ($kind -eq 'maximized') {
            if ($hidden) {
              # ShowWindow(SW_MAXIMIZE) on a hidden window would show it before
              # the renderer is ready; the geometry already fills the work area,
              # so remember the request and apply it once the app shows itself.
              $pendingMaximize = $hWnd
            } else {
              [void][DshWin]::ShowWindow($hWnd, $SW_SHOWMAXIMIZED)
            }
          }
          $elapsed = [int]((Get-Date) - $seenProcessAt).TotalMilliseconds
          Write-KeeperLog ("restored pid={0} hidden={1} elapsedMs={2} monitor={3} state={4} rect={5},{6} {7}x{8}" -f `
            $targetPid, $hidden, $elapsed, $monitor.Key, $kind, $rect[0], $rect[1], $rect[2], $rect[3])
        } else {
          $elapsed = [int]((Get-Date) - $seenProcessAt).TotalMilliseconds
          Write-KeeperLog ("no-state pid={0} hidden={1} elapsedMs={2} monitor={3}" -f $targetPid, (-not $target.Visible), $elapsed, $monitor.Key)
        }
        $restoredFor = $targetPid
      }

      if ($pendingMaximize -ne [IntPtr]::Zero) {
        if ([DshWin]::IsWindow($pendingMaximize) -and [DshWin]::IsWindowVisible($pendingMaximize)) {
          if (-not [DshWin]::IsZoomed($pendingMaximize)) { [void][DshWin]::ShowWindow($pendingMaximize, $SW_SHOWMAXIMIZED) }
          $pendingMaximize = [IntPtr]::Zero
        }
      }

      # Correction pass. The restore above runs while the window is hidden, and
      # the hidden frame is not necessarily the one the app ends up showing: the
      # visible frame was measured at the app default (1296x1009) while the
      # hidden helper held the remembered rectangle (1355x1275). Until the
      # correction window closes, follow the visible frame and put the resolved
      # geometry on it - once, and never while the user is dragging.
      if ($null -ne $resolvedEntry -and (Get-Date) -lt $correctUntil) {
        $visibleFrame = $null
        $all = Get-AppProcesses
        if ($all.Count -gt 0) {
          $candidates = Get-MainWindowCandidates ([int[]]@($all | ForEach-Object { [int]$_.Id }))
          if ($candidates.Count -gt 0) {
            $visibleFrame = $candidates |
              Sort-Object @{ Expression = { [int]$_.Visible }; Descending = $true },
                          @{ Expression = { [int]$_.Titled }; Descending = $true },
                          @{ Expression = 'Area'; Descending = $true } |
              Select-Object -First 1
          }
        }
        if ($null -ne $visibleFrame -and [bool]$visibleFrame.Visible) {
          $wanted = Resolve-Rect $resolvedEntry (Get-MonitorInfoFor ([IntPtr]$visibleFrame.Handle))
          $now = New-Object DshWin+RECT
          $ok = [DshWin]::GetWindowRect([IntPtr]$visibleFrame.Handle, [ref]$now)
          $matches = $ok -and
            ([math]::Abs($now.Left - [int]$wanted[0]) -le 2) -and
            ([math]::Abs($now.Top - [int]$wanted[1]) -le 2) -and
            ([math]::Abs(($now.Right - $now.Left) - [int]$wanted[2]) -le 2) -and
            ([math]::Abs(($now.Bottom - $now.Top) - [int]$wanted[3]) -le 2)
          if (-not $matches) {
            [void][DshWin]::SetWindowPos([IntPtr]$visibleFrame.Handle, [IntPtr]::Zero, `
              [int]$wanted[0], [int]$wanted[1], [int]$wanted[2], [int]$wanted[3], ($SWP_NOZORDER -bor $SWP_NOACTIVATE))
            Write-KeeperLog ("corrected pid={0} rect={1},{2} {3}x{4}" -f `
              [int]$visibleFrame.Pid, $wanted[0], $wanted[1], $wanted[2], $wanted[3])
          }
          # Follow the frame that is actually on screen from now on, so the save
          # loop records the user's geometry instead of the hidden helper's.
          if ($knownHandle -ne [IntPtr]$visibleFrame.Handle) {
            $knownHandle = [IntPtr]$visibleFrame.Handle
            $knownPid = [int]$visibleFrame.Pid
            $targetPid = $knownPid
            $restoredFor = $targetPid
            $lastSig = ''
          }
          $frameVisible = $true
          $correctUntil = [DateTime]::MinValue
        }
      }

      $now = Get-Date
      if (($now - $lastSave).TotalMilliseconds -ge $SAVE_MS -and $now -ge $correctUntil -and -not [DshWin]::IsIconic($hWnd)) {
        $rect = New-Object DshWin+RECT
        if ([DshWin]::GetWindowRect($hWnd, [ref]$rect)) {
          # One cheap comparison gates everything below: placement, monitor
          # lookup and the JSON write only run while the user is actually
          # dragging the window.
          $sig = '{0},{1},{2},{3}' -f $rect.Left, $rect.Top, $rect.Right, $rect.Bottom
          if ($sig -eq $lastSig) { $lastSave = $now; Start-Sleep -Milliseconds $STEADY_MS; continue }
          $lastSig = $sig
          $placement = New-Object DshWin+WINDOWPLACEMENT
          $placement.length = [Runtime.InteropServices.Marshal]::SizeOf($placement)
          $normal = $rect
          $showCmd = 1
          if ([DshWin]::GetWindowPlacement($hWnd, [ref]$placement)) {
            $normal = $placement.rcNormalPosition
            $showCmd = $placement.showCmd
          }
          $zoomed = [bool]([DshWin]::IsZoomed($hWnd)) -or ($showCmd -eq 3)
          $width = [int]($normal.Right - $normal.Left)
          $height = [int]($normal.Bottom - $normal.Top)
          if ($width -ge 400 -and $height -ge 300) {
            $monitor = Get-MonitorInfoFor $hWnd
            $work = Get-WorkRect $monitor
            # GetWindowPlacement already reports the restored rectangle of a
            # maximized window, so classify on the visible rect instead.
            $visW = [int]($rect.Right - $rect.Left)
            $visH = [int]($rect.Bottom - $rect.Top)
            $kind = Get-SnapState ([int]$rect.Left) ([int]$rect.Top) $visW $visH $work $zoomed
            if ($kind -eq 'normal') {
              $saveX = [int]$normal.Left; $saveY = [int]$normal.Top; $saveW = $width; $saveH = $height
            } else {
              $saveX = [int]$rect.Left; $saveY = [int]$rect.Top; $saveW = $visW; $saveH = $visH
            }

            $stateObj = $cachedState
            if ($null -eq $stateObj -or $null -eq $stateObj.PSObject.Properties['screens'] -or $null -eq $stateObj.screens) {
              $stateObj = [pscustomobject]@{ version = 3; screens = [pscustomobject]@{}; lastKey = $monitor.Key }
              $cachedState = $stateObj
            }
            $existing = $null
            if ($stateObj.screens.PSObject.Properties[$monitor.Key]) { $existing = $stateObj.screens.$($monitor.Key) }
            $changed = $null -eq $existing
            if (-not $changed) {
              $changed = ([int]$existing.x -ne $saveX) -or
                         ([int]$existing.y -ne $saveY) -or
                         ([int]$existing.width -ne $saveW) -or
                         ([int]$existing.height -ne $saveH) -or
                         ([int]$existing.dpi -ne [int]$monitor.Dpi) -or
                         ([string]$existing.state -ne $kind)
            }
            # A file written by an older build has a stale root rectangle and
            # v2 `0x0|96` keys; rewriting once fixes both even when the entry
            # itself did not move.
            if (-not $changed) {
              $changed = ($null -eq $stateObj.PSObject.Properties['x']) -or
                         ([int]$stateObj.x -ne $saveX) -or
                         ([int]$stateObj.y -ne $saveY) -or
                         ([int]$stateObj.width -ne $saveW) -or
                         ([int]$stateObj.height -ne $saveH) -or
                         ([bool]$stateObj.maximized -ne ($kind -eq 'maximized')) -or
                         (@($stateObj.screens.PSObject.Properties | Where-Object { -not ([string]$_.Name).StartsWith('\\.\') }).Count -gt 0)
            }
            if ($changed) {
              $entryObj = [pscustomobject]@{
                x = $saveX
                y = $saveY
                width = $saveW
                height = $saveH
                dpi = [int]$monitor.Dpi
                state = $kind
                monitorX = [int]$monitor.Left
                monitorY = [int]$monitor.Top
                monitorW = [int]($monitor.Right - $monitor.Left)
                monitorH = [int]($monitor.Bottom - $monitor.Top)
                savedAt = (Get-Date).ToString('o')
              }
              $stateObj.screens | Add-Member -Force -NotePropertyName $monitor.Key -NotePropertyValue $entryObj
              $stateObj | Add-Member -Force -NotePropertyName version -NotePropertyValue 3
              $stateObj | Add-Member -Force -NotePropertyName lastKey -NotePropertyValue $monitor.Key
              # The v1 root rectangle is still read by older builds and by anyone
              # poking at the file, and a stale root is exactly how the wrong
              # geometry gets restored later, so keep it in step with the entry
              # that was just written.
              $stateObj | Add-Member -Force -NotePropertyName x -NotePropertyValue $saveX
              $stateObj | Add-Member -Force -NotePropertyName y -NotePropertyValue $saveY
              $stateObj | Add-Member -Force -NotePropertyName width -NotePropertyValue $saveW
              $stateObj | Add-Member -Force -NotePropertyName height -NotePropertyValue $saveH
              $stateObj | Add-Member -Force -NotePropertyName maximized -NotePropertyValue ($kind -eq 'maximized')
              # v2 keyed monitors as `0x0|96`; those entries can never match a
              # live display and would only confuse the fallback order.
              foreach ($prop in @($stateObj.screens.PSObject.Properties)) {
                if (-not ([string]$prop.Name).StartsWith('\\.\')) { $stateObj.screens.PSObject.Properties.Remove($prop.Name) }
              }
              try { Write-KeeperState $stateObj } catch { Write-KeeperLog ("write-failed {0}" -f $_.Exception.Message) }
              if ($lastLoggedKey -ne $monitor.Key) {
                Write-KeeperLog ("monitor {0} state={1} rect={2},{3} {4}x{5} dpi={6}" -f $monitor.Key, $kind, $saveX, $saveY, $saveW, $saveH, $monitor.Dpi)
                $lastLoggedKey = $monitor.Key
              }
            }
          }
        }
        $lastSave = $now
      }

      # Before the restore the loop must be fast (a hidden window is only
      # positionable for a few hundred ms); afterwards it only needs to notice a
      # user drag, so it drops to a slow tick and costs almost no CPU.
      $sleep = $(if ($restoredFor -eq $targetPid) { $STEADY_MS } else { $TICK_MS })
      Start-Sleep -Milliseconds $sleep
    }
    catch {
      # A process can exit mid-poll and a WMI read can fail; one bad read must
      # never kill the keeper, or the pid file goes stale and the next launch
      # skips the restore entirely (the window then opens at 1280x820).
      Start-Sleep -Milliseconds 400
    }
  }
}
catch {
  # Startup failures used to be silent (the detached host swallows stdio), which
  # made a keeper that exits immediately indistinguishable from one that never
  # started. Record the reason before cleaning up.
  try { Write-KeeperLog ("FATAL line={0} {1}" -f $_.InvocationInfo.ScriptLineNumber, $_.Exception.Message) } catch { }
  try { Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue } catch { }
  exit 1
}

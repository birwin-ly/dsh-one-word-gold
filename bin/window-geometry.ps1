<#
  Pure geometry for the OneWordGold window keeper.

  Nothing in here touches Win32, a window handle or the file system, so the
  rules that decide "is this window snapped?", "what rectangle do I restore on
  this monitor?" and "which remembered entry applies?" can be unit tested on
  any machine - including a sandbox where Add-Type is unavailable.

  Coordinates are physical pixels in the virtual-screen space, the same units
  GetWindowRect and SetWindowPos use from a PerMonitorV2 aware process.
#>

<#
  Clamp a rectangle into a work area. The window may be smaller than 400x300
  only if the work area itself is (never on a real desktop), and it is always
  fully inside the work area, so a remembered rectangle can never open
  off-screen after a monitor is unplugged.
#>
function Clamp-Rect {
  param([int]$x, [int]$y, [int]$w, [int]$h, $work)
  $wl = [int]$work[0]; $wt = [int]$work[1]; $wr = [int]$work[2]; $wb = [int]$work[3]
  $availW = [Math]::Max(200, $wr - $wl)
  $availH = [Math]::Max(200, $wb - $wt)
  $w = [Math]::Max([Math]::Min(400, $availW), [Math]::Min($w, $availW))
  $h = [Math]::Max([Math]::Min(300, $availH), [Math]::Min($h, $availH))
  $x = [Math]::Max($wl, [Math]::Min($x, $wr - $w))
  $y = [Math]::Max($wt, [Math]::Min($y, $wb - $h))
  return @($x, $y, $w, $h)
}

<#
  Classify a window rectangle as one of the states the keeper remembers.

  Windows reports a snapped window as an ordinary rectangle, so the only way to
  tell a snapped window from a manually resized one is to compare it with the
  work area halves. The 3px tolerance absorbs the rounding the shell applies at
  fractional scaling (125%, 150%) and the border width Windows adds on snap.
#>
function Get-SnapState {
  param([int]$x, [int]$y, [int]$w, [int]$h, $work, [bool]$zoomed = $false)
  if ($zoomed) { return 'maximized' }
  $wl = [int]$work[0]; $wt = [int]$work[1]; $wr = [int]$work[2]; $wb = [int]$work[3]
  $aw = $wr - $wl; $ah = $wb - $wt
  $t = 3
  if ([Math]::Abs($x - $wl) -le $t -and [Math]::Abs($y - $wt) -le $t -and
      [Math]::Abs($w - $aw) -le $t -and [Math]::Abs($h - $ah) -le $t) { return 'maximized' }
  $halfW = [int][Math]::Round($aw / 2)
  $halfH = [int][Math]::Round($ah / 2)
  if ([Math]::Abs($x - $wl) -le $t -and [Math]::Abs($y - $wt) -le $t -and
      [Math]::Abs($w - $halfW) -le $t -and [Math]::Abs($h - $ah) -le $t) { return 'snapped-left' }
  if ([Math]::Abs(($x + $w) - $wr) -le $t -and [Math]::Abs($y - $wt) -le $t -and
      [Math]::Abs($w - $halfW) -le $t -and [Math]::Abs($h - $ah) -le $t) { return 'snapped-right' }
  if ([Math]::Abs($x - $wl) -le $t -and [Math]::Abs($y - $wt) -le $t -and
      [Math]::Abs($w - $aw) -le $t -and [Math]::Abs($h - $halfH) -le $t) { return 'snapped-top' }
  if ([Math]::Abs($x - $wl) -le $t -and [Math]::Abs(($y + $h) - $wb) -le $t -and
      [Math]::Abs($w - $aw) -le $t -and [Math]::Abs($h - $halfH) -le $t) { return 'snapped-bottom' }
  return 'normal'
}

<#
  Turn a remembered state into the rectangle to apply on `monitor`.

  A snapped or maximized entry is recomputed from the CURRENT work area, so it
  still fills the screen after a resolution or taskbar change; a normal entry
  keeps its shape, rescaled when the monitor's scaling changed since the save.

  `monitor` needs Left/Top/Right/Bottom, WorkLeft..WorkBottom and Dpi.
#>
function Resolve-Rect {
  param($entry, $monitor)
  $work = @($monitor.WorkLeft, $monitor.WorkTop, $monitor.WorkRight, $monitor.WorkBottom)
  $wl = [int]$work[0]; $wt = [int]$work[1]; $wr = [int]$work[2]; $wb = [int]$work[3]
  $aw = $wr - $wl; $ah = $wb - $wt
  $kind = 'normal'
  if ($null -ne $entry.PSObject.Properties['state'] -and -not [string]::IsNullOrWhiteSpace([string]$entry.state)) {
    $kind = [string]$entry.state
  } elseif ($null -ne $entry.PSObject.Properties['maximized'] -and [bool]$entry.maximized) {
    $kind = 'maximized'
  }
  switch ($kind) {
    'maximized'      { return @($wl, $wt, $aw, $ah) }
    'snapped-left'   { return (Clamp-Rect $wl $wt ([int][Math]::Round($aw / 2)) $ah $work) }
    'snapped-right'  { return (Clamp-Rect ($wr - [int][Math]::Round($aw / 2)) $wt ([int][Math]::Round($aw / 2)) $ah $work) }
    'snapped-top'    { return (Clamp-Rect $wl $wt $aw ([int][Math]::Round($ah / 2)) $work) }
    'snapped-bottom' { return (Clamp-Rect $wl ($wb - [int][Math]::Round($ah / 2)) $aw ([int][Math]::Round($ah / 2)) $work) }
  }

  $w = [int]$entry.width
  $h = [int]$entry.height
  $x = [int]$entry.x
  $y = [int]$entry.y
  $savedDpi = 0
  if ($null -ne $entry.PSObject.Properties['dpi']) { $savedDpi = [int]$entry.dpi }
  if ($savedDpi -gt 0 -and $savedDpi -ne [int]$monitor.Dpi) {
    # Same apparent size at a different scale: rescale the window and its offset
    # from the monitor origin by the DPI ratio.
    $ratio = [double]$monitor.Dpi / [double]$savedDpi
    $w = [int][Math]::Round($w * $ratio)
    $h = [int][Math]::Round($h * $ratio)
    if ($null -ne $entry.PSObject.Properties['monitorX'] -and $null -ne $entry.PSObject.Properties['monitorY']) {
      $x = [int][Math]::Round([int]$monitor.Left + (($x - [int]$entry.monitorX) * $ratio))
      $y = [int][Math]::Round([int]$monitor.Top + (($y - [int]$entry.monitorY) * $ratio))
    }
  }
  return (Clamp-Rect $x $y $w $h $work)
}

<#
  Pick the entry to restore for `key`.

  Order: the window's own monitor, the monitor it was last seen on, the primary
  monitor, then any entry at all. The last two are what makes "external screen
  unplugged" harmless - the window lands somewhere visible instead of at
  coordinates that no longer exist.
#>
function Select-Entry {
  param($stateObj, [string]$key, [string]$primaryKey)
  if ($null -eq $stateObj) { return $null }
  if ($null -eq $stateObj.PSObject.Properties['screens'] -or $null -eq $stateObj.screens) {
    # v1: one rectangle at the root.
    if ($null -ne $stateObj.PSObject.Properties['width']) { return $stateObj }
    return $null
  }
  $screens = $stateObj.screens
  $lastKey = ''
  if ($null -ne $stateObj.PSObject.Properties['lastKey']) { $lastKey = [string]$stateObj.lastKey }
  foreach ($candidate in @($key, $lastKey, $primaryKey)) {
    if ([string]::IsNullOrWhiteSpace($candidate)) { continue }
    if ($null -ne $screens.PSObject.Properties[$candidate]) { return $screens.$candidate }
  }
  $names = @($screens.PSObject.Properties | ForEach-Object { $_.Name })
  if ($names.Count -gt 0) { return $screens.($names[0]) }
  return $null
}

<#
  The unit tests. Returns the number of failures so the caller can set the exit
  code; prints one PASS/FAIL line per assertion.
#>
function Test-WindowGeometry {
  $script:geoFail = 0
  # Write-Host, not Write-Output: the assertion lines must not pollute the
  # function's return value, which is the failure count the caller checks.
  function Assert-Equal($name, $expected, $actual) {
    if ("$expected" -eq "$actual") { Write-Host ("PASS  {0}" -f $name) }
    else { Write-Host ("FAIL  {0}: expected {1}, got {2}" -f $name, $expected, $actual); $script:geoFail++ }
  }

  $work = @(0, 0, 1920, 1040)
  Assert-Equal 'maximize flag wins over geometry' 'maximized'      (Get-SnapState 0 0 1920 1040 $work $true)
  Assert-Equal 'full work area is maximized'      'maximized'      (Get-SnapState 0 0 1920 1040 $work $false)
  Assert-Equal 'left half is snapped-left'        'snapped-left'   (Get-SnapState 0 0 960 1040 $work)
  Assert-Equal 'right half is snapped-right'      'snapped-right'  (Get-SnapState 960 0 960 1040 $work)
  Assert-Equal 'top half is snapped-top'          'snapped-top'    (Get-SnapState 0 0 1920 520 $work)
  Assert-Equal 'bottom half is snapped-bottom'    'snapped-bottom' (Get-SnapState 0 520 1920 520 $work)
  Assert-Equal 'free rectangle is normal'         'normal'         (Get-SnapState 200 120 1000 700 $work)
  Assert-Equal '1px rounding still snaps'         'snapped-left'   (Get-SnapState 0 0 959 1039 $work)
  Assert-Equal 'a maximized-looking rect without the flag still counts' 'maximized' (Get-SnapState 1 1 1919 1039 $work)

  $mon = [pscustomobject]@{ Left = 0; Top = 0; Right = 1920; Bottom = 1080
    WorkLeft = 0; WorkTop = 0; WorkRight = 1920; WorkBottom = 1040; Dpi = 96 }
  $entry = [pscustomobject]@{ x = 100; y = 100; width = 1280; height = 820; dpi = 96
    monitorX = 0; monitorY = 0; state = 'normal' }
  Assert-Equal 'normal restore keeps geometry'    '100,100,1280,820' ((Resolve-Rect $entry $mon) -join ',')

  $mon150 = [pscustomobject]@{ Left = 0; Top = 0; Right = 1920; Bottom = 1080
    WorkLeft = 0; WorkTop = 0; WorkRight = 1920; WorkBottom = 1040; Dpi = 144 }
  $entry144 = [pscustomobject]@{ x = 150; y = 150; width = 1920; height = 1230; dpi = 144
    monitorX = 0; monitorY = 0; state = 'normal' }
  Assert-Equal 'DPI 144 -> 96 rescales down'      '100,100,1280,820' ((Resolve-Rect $entry144 $mon) -join ',')
  $entrySmall = [pscustomobject]@{ x = 100; y = 100; width = 800; height = 500; dpi = 96
    monitorX = 0; monitorY = 0; state = 'normal' }
  Assert-Equal 'DPI 96 -> 144 rescales up'        '150,150,1200,750' ((Resolve-Rect $entrySmall $mon150) -join ',')

  $entryMax = [pscustomobject]@{ x = 10; y = 10; width = 800; height = 600; dpi = 96; state = 'maximized' }
  Assert-Equal 'maximized uses current work area' '0,0,1920,1040' ((Resolve-Rect $entryMax $mon) -join ',')
  $entrySnap = [pscustomobject]@{ x = 0; y = 0; width = 960; height = 1040; dpi = 96; state = 'snapped-left' }
  Assert-Equal 'snapped-left recomputed'          '0,0,960,1040' ((Resolve-Rect $entrySnap $mon) -join ',')
  $entrySnapR = [pscustomobject]@{ x = 960; y = 0; width = 960; height = 1040; dpi = 96; state = 'snapped-right' }
  Assert-Equal 'snapped-right recomputed'         '960,0,960,1040' ((Resolve-Rect $entrySnapR $mon) -join ',')

  # A smaller work area (taskbar added / resolution dropped) must re-fit a
  # snapped window instead of leaving half of it outside the screen.
  $small = [pscustomobject]@{ Left = 0; Top = 0; Right = 1366; Bottom = 768
    WorkLeft = 0; WorkTop = 0; WorkRight = 1366; WorkBottom = 728; Dpi = 96 }
  Assert-Equal 'snapped fits a smaller screen'    '0,0,683,728' ((Resolve-Rect $entrySnap $small) -join ',')

  # Off-screen guard: a rectangle remembered on a 2560-wide screen, restored on
  # this 1920 one, must not hang off the right edge.
  $entryWide = [pscustomobject]@{ x = 1800; y = 200; width = 1200; height = 800; dpi = 96
    monitorX = 0; monitorY = 0; state = 'normal' }
  Assert-Equal 'offscreen rectangle clamped'      '720,200,1200,800' ((Resolve-Rect $entryWide $mon) -join ',')
  $entryHuge = [pscustomobject]@{ x = 0; y = 0; width = 4000; height = 3000; dpi = 96
    monitorX = 0; monitorY = 0; state = 'normal' }
  Assert-Equal 'oversized rectangle clamped'      '0,0,1920,1040' ((Resolve-Rect $entryHuge $mon) -join ',')

  # Entry selection: own monitor, then last monitor, then primary, then any.
  $stateObj = [pscustomobject]@{
    version = 3
    lastKey = 'D2'
    screens = [pscustomobject]@{
      D1 = [pscustomobject]@{ state = 'normal'; width = 800; height = 600; x = 0; y = 0; dpi = 96 }
      D2 = [pscustomobject]@{ state = 'normal'; width = 900; height = 700; x = 0; y = 0; dpi = 96 }
    }
  }
  Assert-Equal 'exact monitor wins'               '800' ((Select-Entry $stateObj 'D1' 'D1').width)
  Assert-Equal 'unplugged falls back to lastKey'  '900' ((Select-Entry $stateObj 'D9' 'D1').width)
  $stateNoLast = [pscustomobject]@{ version = 3; screens = [pscustomobject]@{
    D1 = [pscustomobject]@{ state = 'normal'; width = 800; height = 600; x = 0; y = 0; dpi = 96 } } }
  Assert-Equal 'unplugged falls back to primary'  '800' ((Select-Entry $stateNoLast 'D9' 'D1').width)
  $stateAny = [pscustomobject]@{ version = 3; lastKey = 'D9'; screens = [pscustomobject]@{
    D7 = [pscustomobject]@{ state = 'normal'; width = 640; height = 480; x = 0; y = 0; dpi = 96 } } }
  Assert-Equal 'unknown screens fall back to any entry' '640' ((Select-Entry $stateAny 'D1' 'D2').width)
  Assert-Equal 'empty state yields null'          'True' ($null -eq (Select-Entry $null 'D1' 'D1'))
  $v1 = [pscustomobject]@{ width = 1000; height = 700; x = 5; y = 5 }
  Assert-Equal 'v1 state still readable'          '1000' ((Select-Entry $v1 'D1' 'D1').width)

  return $script:geoFail
}


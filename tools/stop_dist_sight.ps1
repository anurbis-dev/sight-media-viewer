# Stops every Sight running from a build folder (build_exe.bat runs this before PyInstaller clears dist\Sight),
# and closes that Sight's app window first. Killing Sight.exe alone left its Edge / Chrome window alive on a dead
# page (the browser is a separate process), so each rebuild under an open Sight left a stale "Sight <old version>"
# window behind.
#
# The windows are found by port: Sight opens its browser with --app=http://127.0.0.1:<port>/, and <port> is what the
# build folder's Sight.exe listens on. Only the browser's main process carries that flag on its command line. Its
# windows get WM_CLOSE (a normal close, so the next launch shows no "restore pages" prompt); a browser that does not
# close within a few seconds is left alone. Known limits, both from Sight's browser profile being shared with a
# source run (Sight.bat), where Chromium hands a second launch over to the browser process already running: a
# source-run window inside the build's browser process closes too; and the reverse, a build's window handed over to
# a browser a source run started first, is not found (that process's command line carries the source run's port),
# so it stays open on a dead page as before.
param([Parameter(Mandatory = $true)][string]$Dist)

$ErrorActionPreference = 'SilentlyContinue'
$dist = [IO.Path]::GetFullPath($Dist).TrimEnd('\')
$sights = @(Get-Process Sight | Where-Object { $_.Path -like "$dist\*" })
if (-not $sights) { exit 0 }

$ports = @(Get-NetTCPConnection -State Listen -OwningProcess $sights.Id | ForEach-Object { [string]$_.LocalPort })
$browsers = @()
if ($ports) {
    $browsers = @(Get-CimInstance Win32_Process | Where-Object {
        $_.CommandLine -and $_.CommandLine -notmatch '--type=' -and
        $_.CommandLine -match '--app=http://127\.0\.0\.1:(\d+)/' -and $ports -contains $Matches[1]
    } | ForEach-Object { [int]$_.ProcessId })
}

if ($browsers) {
    Add-Type -Namespace SightBuild -Name Win -MemberDefinition @'
public delegate bool EnumProc(System.IntPtr hwnd, System.IntPtr lParam);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, System.IntPtr lParam);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool IsWindowVisible(System.IntPtr hwnd);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hwnd, out uint pid);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool PostMessage(System.IntPtr hwnd, uint msg, System.IntPtr w, System.IntPtr l);
'@
    $cb = [SightBuild.Win+EnumProc]{
        param($hwnd, $l)
        $procId = [uint32]0
        [void][SightBuild.Win]::GetWindowThreadProcessId($hwnd, [ref]$procId)
        if ($browsers -contains [int]$procId -and [SightBuild.Win]::IsWindowVisible($hwnd)) {
            [void][SightBuild.Win]::PostMessage($hwnd, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)  # WM_CLOSE
        }
        return $true
    }
    [void][SightBuild.Win]::EnumWindows($cb, [IntPtr]::Zero)
    $deadline = (Get-Date).AddSeconds(5)
    while ((Get-Date) -lt $deadline -and (Get-Process -Id $browsers)) { Start-Sleep -Milliseconds 200 }
}

$sights | Stop-Process -Force
Start-Sleep -Seconds 1

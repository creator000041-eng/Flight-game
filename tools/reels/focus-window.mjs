// Windows only: raise the newly launched, isolated recorder window. Never
// enumerate or activate windows belonging to other processes or profiles.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const bringToFrontScript=String.raw`
$ErrorActionPreference = 'Stop'
$targetPid = [uint32]$env:SUNWARD_CAPTURE_BROWSER_PID
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class SunwardCaptureWindow {
    private delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr param);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr param);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int maxCount);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr hwnd, int command);
    [DllImport("user32.dll", SetLastError=true)] private static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr hwnd);
    public static IntPtr Find(uint targetPid) {
        IntPtr found=IntPtr.Zero;
        EnumWindows(delegate(IntPtr hwnd, IntPtr param) {
            uint owner;
            GetWindowThreadProcessId(hwnd, out owner);
            if (owner != targetPid || !IsWindowVisible(hwnd)) return true;
            StringBuilder title = new StringBuilder(256);
            GetWindowText(hwnd, title, title.Capacity);
            if (title.ToString().IndexOf("Sunward Recorder", StringComparison.OrdinalIgnoreCase)<0) return true;
            found=hwnd;
            return false;
        }, IntPtr.Zero);
        return found;
    }
    public static bool Raise(IntPtr hwnd, uint targetPid) {
        uint owner;
        GetWindowThreadProcessId(hwnd, out owner);
        if (hwnd==IntPtr.Zero || owner!=targetPid) return false;
        if (IsIconic(hwnd)) ShowWindowAsync(hwnd, 9); // SW_RESTORE
        // HWND_TOPMOST; SWP_NOSIZE | SWP_NOMOVE | SWP_SHOWWINDOW.
        bool placed=SetWindowPos(hwnd, new IntPtr(-1), 0, 0, 0, 0, 0x43);
        if (placed) SetForegroundWindow(hwnd); // May be restricted by Windows.
        return placed;
    }
}
'@
$deadline = [DateTime]::UtcNow.AddSeconds(15)
do {
    $browser = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
    if (!$browser -or $browser.ProcessName -notin @('chrome','msedge')) {
        throw 'The isolated capture browser is no longer running.'
    }
    $window = [SunwardCaptureWindow]::Find($targetPid)
    if ($window -ne [IntPtr]::Zero -and [SunwardCaptureWindow]::Raise($window, $targetPid)) {
        Write-Output 'Recorder window pinned above normal windows.'
        exit 0
    }
    Start-Sleep -Milliseconds 250
} while ([DateTime]::UtcNow -lt $deadline)
throw 'Could not raise the recorder window. Switch to it manually if necessary.'
`;

export function raiseCaptureWindow(browserPid,logger=console.log){
 if(process.platform!=='win32'||!Number.isSafeInteger(browserPid)||browserPid<=0)return null;
 // Only trusted, fixed code from this module; encoding preserves Windows
 // PowerShell's multiline quoting without shell interpolation.
 const fixedExe=process.env.SystemRoot&&path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
 const executable=fixedExe&&fs.existsSync(fixedExe)?fixedExe:'powershell.exe';
 const child=spawn(executable,['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(bringToFrontScript,'utf16le').toString('base64')],{
  windowsHide:true,shell:false,stdio:['ignore','pipe','pipe'],env:{...process.env,SUNWARD_CAPTURE_BROWSER_PID:String(browserPid)}
 });
 let stdout='',stderr='',failed=false;
 child.stdout.on('data',b=>stdout=(stdout+b.toString()).slice(-512));
 child.stderr.on('data',b=>stderr=(stderr+b.toString()).slice(-1024));
 child.once('error',error=>{failed=true;logger('Recorder window warning: '+error.message+'; switch to it manually if needed.')});
 child.once('close',code=>{
  if(failed||child.killed)return;
  if(code===0)logger(stdout.trim()||'Recorder window brought to front.');
  else logger('Recorder window warning: unable to pin it above other windows. Switch to it manually if needed.'+(stderr?' ('+stderr.replace(/\s+/g,' ').slice(0,180)+')':''));
 });
 return child;
}

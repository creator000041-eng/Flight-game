// Windows only: raise the newly launched, isolated recorder window. Only
// act on windows belonging to the exact isolated browser process.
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
    [StructLayout(LayoutKind.Sequential)] private struct Rect {
        public int left, top, right, bottom;
    }
    [StructLayout(LayoutKind.Sequential)] private struct MonitorInfo {
        public int cbSize;
        public Rect monitor, work;
        public uint flags;
    }
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr param);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int maxCount);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetClassName(IntPtr hwnd, StringBuilder text, int maxCount);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr hwnd, int command);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
    [DllImport("user32.dll", CharSet=CharSet.Auto)] private static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
    [DllImport("user32.dll", SetLastError=true)] private static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool BringWindowToTop(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();

    public static bool NamedRecorder(IntPtr hwnd) {
        StringBuilder title = new StringBuilder(256);
        GetWindowText(hwnd, title, title.Capacity);
        return title.ToString().IndexOf("Sunward Recorder", StringComparison.OrdinalIgnoreCase)>=0;
    }
    public static IntPtr Find(uint targetPid) {
        IntPtr found=IntPtr.Zero, early=IntPtr.Zero;
        int earlyCount=0;
        EnumWindows(delegate(IntPtr hwnd, IntPtr param) {
            uint owner;
            GetWindowThreadProcessId(hwnd, out owner);
            if (owner != targetPid || !IsWindowVisible(hwnd)) return true;
            if (NamedRecorder(hwnd)) { found=hwnd; return false; }
            // A Chromium app window can be visible before its HTML title loads.
            // Only use this early option if our isolated PID owns one such window.
            StringBuilder cls = new StringBuilder(128);
            Rect r;
            GetClassName(hwnd, cls, cls.Capacity);
            if (cls.ToString()=="Chrome_WidgetWin_1" && GetWindowRect(hwnd, out r) && r.right-r.left>100 && r.bottom-r.top>100) {
                early=hwnd; earlyCount++;
            }
            return true;
        }, IntPtr.Zero);
        return found!=IntPtr.Zero ? found : earlyCount==1 ? early : IntPtr.Zero;
    }
    public static bool IsForeground(IntPtr hwnd) {
        return hwnd!=IntPtr.Zero && GetForegroundWindow()==hwnd;
    }
    public static IntPtr ActiveMonitor() {
        IntPtr active=GetForegroundWindow();
        return active==IntPtr.Zero ? IntPtr.Zero : MonitorFromWindow(active, 2);
    }
    public static bool Raise(IntPtr hwnd, uint targetPid, IntPtr monitor) {
        uint owner;
        GetWindowThreadProcessId(hwnd, out owner);
        if (hwnd==IntPtr.Zero || owner!=targetPid) return false;
        if (IsIconic(hwnd)) ShowWindowAsync(hwnd, 9); // SW_RESTORE
        // Move only this recorder to the display with the user's foreground
        // window, if it opened on a different monitor.
        if (monitor!=IntPtr.Zero && MonitorFromWindow(hwnd, 2)!=monitor) {
            MonitorInfo info=new MonitorInfo();
            info.cbSize=Marshal.SizeOf(typeof(MonitorInfo));
            Rect rect;
            if (GetMonitorInfo(monitor, ref info) && GetWindowRect(hwnd, out rect)) {
                int width=Math.Min(rect.right-rect.left,info.work.right-info.work.left);
                int height=Math.Min(rect.bottom-rect.top,info.work.bottom-info.work.top);
                int x=info.work.left+(info.work.right-info.work.left-width)/2;
                int y=info.work.top+(info.work.bottom-info.work.top-height)/2;
                SetWindowPos(hwnd,new IntPtr(-1),x,y,width,height,0x40); // SWP_SHOWWINDOW
            }
        }
        BringWindowToTop(hwnd);
        bool placed=SetWindowPos(hwnd,new IntPtr(-1),0,0,0,0,0x43);
        if (!IsForeground(hwnd)) SetForegroundWindow(hwnd);
        return placed;
    }
}
'@
$monitor = [SunwardCaptureWindow]::ActiveMonitor()
$deadline = [DateTime]::UtcNow.AddSeconds(15)
$lastWindow = [IntPtr]::Zero
$wasNamed = $false
$attempts = 0
$pinned = $false
$lastAttempt = [DateTime]::MinValue
do {
    $browser = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
    if (!$browser -or $browser.ProcessName -notin @('chrome','msedge')) {
        throw 'The isolated capture browser is no longer running.'
    }
    $window = [SunwardCaptureWindow]::Find($targetPid)
    if ($window -ne [IntPtr]::Zero) {
        $named = [SunwardCaptureWindow]::NamedRecorder($window)
        if ($window -ne $lastWindow -or ($named -and !$wasNamed)) {
            $attempts=0
            $pinned=$false
            $lastAttempt=[DateTime]::MinValue
            $lastWindow=$window
            $wasNamed=$named
        }
        if ($attempts -lt 4 -and ([DateTime]::UtcNow-$lastAttempt).TotalMilliseconds -ge 350) {
            $pinned = [SunwardCaptureWindow]::Raise($window,$targetPid,$monitor) -or $pinned
            $attempts++
            $lastAttempt=[DateTime]::UtcNow
            # AppActivate targets only the isolated PID. No simulated keys or
            # changes to system focus policy.
            if ($named -and $attempts -eq 2 -and ![SunwardCaptureWindow]::IsForeground($window)) {
                try {
                    $shell = New-Object -ComObject WScript.Shell
                    $null = $shell.AppActivate([int]$targetPid)
                    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shell)
                } catch { }
            }
        }
        if ($named -and $pinned -and [SunwardCaptureWindow]::IsForeground($window)) {
            Write-Output 'Recorder window is topmost and foreground activation was confirmed.'
            exit 0
        }
        if ($named -and $attempts -ge 4 -and ([DateTime]::UtcNow-$lastAttempt).TotalMilliseconds -ge 350) {
            if ($pinned) {
                Write-Output 'Recorder window is topmost, but Windows did not grant keyboard focus. Switch to it if needed.'
                exit 0
            }
            throw 'Could not pin the recorder window. Switch to it manually if necessary.'
        }
    }
    Start-Sleep -Milliseconds 100
} while ([DateTime]::UtcNow -lt $deadline)
throw 'Could not verify the recorder window before the timeout. Switch to it manually if necessary.'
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

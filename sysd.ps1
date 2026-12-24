param([int]$ParentPid = 0)
# Demon systemowy SynDesk. Siedzi bezczynnie i odpowiada tylko na polecenia ze stdin (zero obciazenia CPU w spoczynku).
# Protokol: "id<TAB>komenda args"  ->  "id<TAB>json"
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class Vol {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCom {}
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator { int EnumAudioEndpoints(int f, int s, out IntPtr d); int GetDefaultAudioEndpoint(int f, int r, out IMMDevice d); }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice { int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
  [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr p); int UnregisterControlChangeNotify(IntPtr p); int GetChannelCount(out uint c);
    int SetMasterVolumeLevel(float l, ref Guid g); int SetMasterVolumeLevelScalar(float l, ref Guid g);
    int GetMasterVolumeLevel(out float l); int GetMasterVolumeLevelScalar(out float l);
    int SetChannelVolumeLevel(uint n, float l, ref Guid g); int SetChannelVolumeLevelScalar(uint n, float l, ref Guid g);
    int GetChannelVolumeLevel(uint n, out float l); int GetChannelVolumeLevelScalar(uint n, out float l);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g); int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
  }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadLibrary(string f);
  [DllImport("kernel32.dll")] static extern IntPtr GetProcAddress(IntPtr m, string n);
  delegate int DllGetClassObjectFn(ref Guid clsid, ref Guid iid, out IntPtr ppv);
  [ComImport, Guid("00000001-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IClassFactory { int CreateInstance(IntPtr outer, ref Guid iid, out IntPtr obj); int LockServer([MarshalAs(UnmanagedType.Bool)] bool l); }
  // Na tym komputerze MMDevAPI nie jest zarejestrowane w rejestrze, wiec fabryke klasy bierzemy prosto z biblioteki
  static IMMDeviceEnumerator MakeEnum() {
    try { return (IMMDeviceEnumerator)new MMDeviceEnumeratorCom(); } catch { }
    IntPtr m = LoadLibrary("MMDevAPI.dll"); IntPtr f = GetProcAddress(m, "DllGetClassObject");
    DllGetClassObjectFn fn = (DllGetClassObjectFn)Marshal.GetDelegateForFunctionPointer(f, typeof(DllGetClassObjectFn));
    Guid clsid = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"), icf = new Guid("00000001-0000-0000-C000-000000000046"), iid = typeof(IMMDeviceEnumerator).GUID;
    IntPtr pf; Marshal.ThrowExceptionForHR(fn(ref clsid, ref icf, out pf));
    IClassFactory cf = (IClassFactory)Marshal.GetObjectForIUnknown(pf);
    IntPtr po; Marshal.ThrowExceptionForHR(cf.CreateInstance(IntPtr.Zero, ref iid, out po));
    return (IMMDeviceEnumerator)Marshal.GetObjectForIUnknown(po);
  }
  static IAudioEndpointVolume Ep() {
    IMMDeviceEnumerator e = MakeEnum();
    IMMDevice d; e.GetDefaultAudioEndpoint(0, 1, out d);
    Guid g = typeof(IAudioEndpointVolume).GUID; object o; d.Activate(ref g, 23, IntPtr.Zero, out o);
    return (IAudioEndpointVolume)o;
  }
  public static int Get() { float v; Ep().GetMasterVolumeLevelScalar(out v); return (int)Math.Round(v * 100); }
  public static bool Muted() { bool m; Ep().GetMute(out m); return m; }
  public static void Set(int p) { Guid g = Guid.Empty; if (p < 0) p = 0; if (p > 100) p = 100; Ep().SetMasterVolumeLevelScalar(p / 100f, ref g); }
  public static void Mute(bool m) { Guid g = Guid.Empty; Ep().SetMute(m, ref g); }
}

public static class Win {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte sc, uint fl, UIntPtr ex);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int sz);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int l, t, r, b; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
  static bool Flat(IntPtr h) { RC r; return GetWindowRect(h, out r) && !IsIconic(h) && (r.r - r.l < 1 || r.b - r.t < 1); }
  // okno 0x0 (np. zaslepka OpenWith.exe) nic nie pokazuje: liczy sie prawdziwe okno, ktorego jest wlascicielem, jesli takie ma
  static IntPtr Owned(IntPtr own) {
    IntPtr res = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr l) { int ck; if (GetWindow(h, 4) != own || !IsWindowVisible(h) || Flat(h)) return true; DwmGetWindowAttribute(h, 14, out ck, 4); if (ck != 0) return true; res = h; return false; }, IntPtr.Zero);
    return res;
  }
  public static List<string> List() {
    List<string> r = new List<string>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h)) return true;
      int cloaked; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return true;
      int ex = GetWindowLong(h, -20);
      bool tool = (ex & 0x80) != 0, app = (ex & 0x40000) != 0;
      if (tool && !app) return true;
      if (GetWindow(h, 4) != IntPtr.Zero && !app) return true;
      StringBuilder t = new StringBuilder(256); GetWindowText(h, t, 256);
      if (t.Length == 0) return true;
      if (Flat(h)) { h = Owned(h); if (h == IntPtr.Zero) return true; StringBuilder o = new StringBuilder(256); GetWindowText(h, o, 256); if (o.Length > 0) t = o; }
      StringBuilder c = new StringBuilder(64); GetClassName(h, c, 64);
      uint pid; GetWindowThreadProcessId(h, out pid);
      r.Add(h.ToInt64() + "|" + pid + "|" + c + "|" + t);
      return true;
    }, IntPtr.Zero);
    return r;
  }
  public static void Activate(long hv) {
    IntPtr h = new IntPtr(hv);
    if (IsIconic(h)) ShowWindow(h, 9);
    IntPtr fg = GetForegroundWindow(); uint pid;
    uint ft = fg == IntPtr.Zero ? 0 : GetWindowThreadProcessId(fg, out pid);
    uint me = GetCurrentThreadId(); uint tt = GetWindowThreadProcessId(h, out pid);
    if (ft != 0 && ft != me) AttachThreadInput(me, ft, true);
    if (tt != 0 && tt != me && tt != ft) AttachThreadInput(me, tt, true);
    BringWindowToTop(h); SetForegroundWindow(h);
    if (ft != 0 && ft != me) AttachThreadInput(me, ft, false);
    if (tt != 0 && tt != me && tt != ft) AttachThreadInput(me, tt, false);
  }
  // okno pulpitu: nad tapeta i ikonami, pod wszystkimi aplikacjami, nie aktywuje sie i nie znika po Win+D
  public static void Pin(long hv) {
    IntPtr h = new IntPtr(hv);
    int ex = GetWindowLong(h, -20); int want = ex | 0x80 | 0x08000000;
    if (want != ex) SetWindowLong(h, -20, want);
    if (IsIconic(h)) ShowWindow(h, 4);
    else if (!IsWindowVisible(h)) ShowWindow(h, 4);
    SetWindowPos(h, new IntPtr(1), 0, 0, 0, 0, 0x0013);
    IntPtr pm = FindWindow("Progman", null);
    if (pm != IntPtr.Zero) SetWindowPos(pm, new IntPtr(1), 0, 0, 0, 0, 0x0013);
  }
  public static void Close(long hv) { PostMessage(new IntPtr(hv), 0x0010, IntPtr.Zero, IntPtr.Zero); }
}
"@

# --- pomocnicze WinRT ---
$asOp = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) { $t = $asOp.MakeGenericMethod($type).Invoke($null, @($op)); [void]$t.Wait(-1); $t.Result }
$null = [Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
$null = [Windows.Devices.Radios.RadioAccessStatus, Windows.System.Devices, ContentType = WindowsRuntime]
function GetRadios { Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]) }

Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class Guard {
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte sc, int fl, int ex);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  public static bool Down() { return (GetAsyncKeyState(1) & 0x8000) != 0 || (GetAsyncKeyState(2) & 0x8000) != 0 || (GetAsyncKeyState(4) & 0x8000) != 0; }
  public static bool Full() {
    IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return false;
    var sb = new StringBuilder(64); GetClassName(h, sb, 64); string c = sb.ToString();
    if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd") return false;
    RECT r; if (!GetWindowRect(h, out r)) return false;
    bool caption = (GetWindowLong(h, -16) & 0xC00000) == 0xC00000;
    return !caption && r.l <= 0 && r.t <= 0 && r.r >= GetSystemMetrics(0) && r.b >= GetSystemMetrics(1);
  }
  public static void WinKey(byte k) { keybd_event(0x5B, 0, 0, 0); keybd_event(k, 0, 0, 0); keybd_event(k, 0, 2, 0); keybd_event(0x5B, 0, 2, 0); }
}
"@

function Rot13($s) { -join ($s.ToCharArray() | % { $c = [int]$_; if ($c -ge 65 -and $c -le 90) { [char](($c - 65 + 13) % 26 + 65) } elseif ($c -ge 97 -and $c -le 122) { [char](($c - 97 + 13) % 26 + 97) } else { $_ } }) }

function Get-Status {
  # kazda czesc osobno: brak glosnika, baterii albo radia nie moze zabrac reszty stanu. -1 = nie ma takiego urzadzenia
  $vol = -1; $mute = $false
  try { $vol = [Vol]::Get(); $mute = [Vol]::Muted() } catch { $vol = -1; $mute = $false }
  $ps = $null; $pct = 100; $hasBatt = $false; $charging = $true; $mins = -1
  try { $ps = [System.Windows.Forms.SystemInformation]::PowerStatus; $pct = [math]::Max(0, [math]::Min(100, [int]([math]::Round($ps.BatteryLifePercent * 100)))); $charging = ($ps.PowerLineStatus -eq 'Online'); $hasBatt = ("$($ps.BatteryChargeStatus)" -notmatch 'NoSystemBattery|Unknown'); $mins = $ps.BatteryLifeRemaining } catch {}
  $bright = -1
  try { $b = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness; if ($b) { $bright = [int]@($b)[0].CurrentBrightness } } catch {}
  $wifi = 'Off'; $bt = 'Off'; $btOk = $false; $wifiOk = $false
  try { foreach ($r in GetRadios) { if ($r.Kind -eq 'WiFi') { $wifiOk = $true; $wifi = "$($r.State)" } elseif ($r.Kind -eq 'Bluetooth') { $btOk = $true; $bt = "$($r.State)" } } } catch {}
  $conn = $false
  try { foreach ($n in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) { if ($n.NetworkInterfaceType -eq 'Wireless80211' -and $n.OperationalStatus -eq 'Up') { $conn = $true } } } catch {}
  $eth = $false
  try { foreach ($n in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) { if ($n.NetworkInterfaceType -eq 'Ethernet' -and $n.OperationalStatus -eq 'Up' -and $n.Description -notmatch 'Virtual|VMware|Hyper-V|Tailscale|Bluetooth|WSL') { $eth = $true } } } catch {}
  [ordered]@{
    vol = $vol; mute = $mute; bright = $bright
    batt = $pct; charging = $charging; hasBatt = $hasBatt
    mins = $mins
    wifi = $wifi; wifiOk = $wifiOk; wifiConn = $conn; eth = $eth; bt = $bt; btOk = $btOk
  } | ConvertTo-Json -Compress
}

# Ikony, ktorych SynDesk nie odczyta sam: to samo zrodlo co menu Start (IShellItemImageFactory) i ikona, ktora okno podaje o sobie.
# Kompilowane dopiero przy pierwszym uzyciu.
$script:icoOk = $false
function Use-Ico {
  if ($script:icoOk) { return }
  Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class Ico {
  [StructLayout(LayoutKind.Sequential)] public struct SZ { public int cx, cy; }
  [StructLayout(LayoutKind.Sequential)] struct BM { public int type, w, h, wb; public short planes, bpp; public IntPtr bits; }
  [StructLayout(LayoutKind.Sequential)] struct BIH { public int size, w, h; public short planes, bpp; public int comp, img, xp, yp, used, imp; }
  [StructLayout(LayoutKind.Sequential, Pack = 4)] struct PK { public Guid f; public int id; }
  [StructLayout(LayoutKind.Sequential)] struct PV { public short vt, r1, r2, r3; public IntPtr p, q; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFactory { [PreserveSig] int GetImage(SZ s, int f, out IntPtr h); }
  [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IStore { [PreserveSig] int GetCount(out int n); [PreserveSig] int GetAt(int i, out PK k); [PreserveSig] int GetValue(ref PK k, out PV v); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHCreateItemFromParsingName(string n, IntPtr c, ref Guid i, [MarshalAs(UnmanagedType.Interface)] out IFactory o);
  [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid i, [MarshalAs(UnmanagedType.Interface)] out IStore o);
  [DllImport("ole32.dll")] static extern int PropVariantClear(ref PV v);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  [DllImport("gdi32.dll")] static extern int GetObject(IntPtr h, int n, out BM b);
  [DllImport("gdi32.dll")] static extern int GetDIBits(IntPtr dc, IntPtr h, int s, int n, byte[] b, ref BIH i, int u);
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, int m, IntPtr w, IntPtr l, int f, int ms, out IntPtr r);
  [DllImport("user32.dll", EntryPoint = "GetClassLongPtrW")] static extern IntPtr GetClassLongPtr(IntPtr h, int i);
  [DllImport("user32.dll")] static extern IntPtr LoadIcon(IntPtr h, IntPtr n);
  static string Png(Bitmap b) { using (var m = new MemoryStream()) { b.Save(m, ImageFormat.Png); return Convert.ToBase64String(m.ToArray()); } }
  public static string Shell(string name) {
    Guid g = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"); IFactory f; if (SHCreateItemFromParsingName(name, IntPtr.Zero, ref g, out f) != 0 || f == null) return "";
    IntPtr h = IntPtr.Zero; try { SZ s; s.cx = 64; s.cy = 64; if (f.GetImage(s, 4, out h) != 0 || h == IntPtr.Zero) return ""; return FromBitmap(h); } finally { if (h != IntPtr.Zero) DeleteObject(h); Marshal.ReleaseComObject(f); }
  }
  // Image.FromHbitmap gubi przezroczystosc, wiec piksele kopiuje sam
  static string FromBitmap(IntPtr h) {
    BM m; if (GetObject(h, Marshal.SizeOf(typeof(BM)), out m) == 0 || m.w < 1 || m.h == 0) return ""; int w = m.w, n = Math.Abs(m.h); byte[] px = new byte[w * n * 4];
    BIH i = new BIH(); i.size = 40; i.w = w; i.h = -n; i.planes = 1; i.bpp = 32; IntPtr dc = GetDC(IntPtr.Zero); try { if (GetDIBits(dc, h, 0, n, px, ref i, 0) == 0) return ""; } finally { ReleaseDC(IntPtr.Zero, dc); }
    bool a = false; for (int k = 3; k < px.Length; k += 4) if (px[k] != 0) { a = true; break; } if (!a) for (int k = 3; k < px.Length; k += 4) px[k] = 255;
    using (var b = new Bitmap(w, n, PixelFormat.Format32bppPArgb)) { var d = b.LockBits(new Rectangle(0, 0, w, n), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb); for (int y = 0; y < n; y++) Marshal.Copy(px, y * w * 4, new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), w * 4); b.UnlockBits(d); return Png(b); }
  }
  static string AppId(IntPtr h) {
    Guid g = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"); IStore s; if (SHGetPropertyStoreForWindow(h, ref g, out s) != 0 || s == null) return "";
    try { PK k; k.f = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"); k.id = 5; PV v; if (s.GetValue(ref k, out v) != 0) return ""; string r = v.vt == 31 ? Marshal.PtrToStringUni(v.p) : ""; PropVariantClear(ref v); return r ?? ""; } finally { Marshal.ReleaseComObject(s); }
  }
  public static string Window(long hw) {
    IntPtr h = new IntPtr(hw), r; string id = ""; try { id = AppId(h); } catch {} if (id != "" && id.IndexOf('!') > 0) { string p = Shell("shell:AppsFolder\\" + id); if (p != "") return p; }
    IntPtr none = LoadIcon(IntPtr.Zero, new IntPtr(32512)), ic = IntPtr.Zero;
    foreach (int k in new int[] { 1, 2, 0 }) { if (SendMessageTimeout(h, 0x7F, new IntPtr(k), IntPtr.Zero, 2, 250, out r) == IntPtr.Zero) break; if (r != IntPtr.Zero && r != none) { ic = r; break; } }
    if (ic == IntPtr.Zero) foreach (int k in new int[] { -14, -34 }) { r = GetClassLongPtr(h, k); if (r != IntPtr.Zero && r != none) { ic = r; break; } }
    if (ic == IntPtr.Zero) return ""; using (var i = Icon.FromHandle(ic)) using (var b = i.ToBitmap()) return Png(b);
  }
}
"@
  $script:icoOk = $true
}
function Get-Ico($kind, $arg) {
  Use-Ico
  $png = if ($kind -eq 'w') { [Ico]::Window([int64]$arg) } else { [Ico]::Shell([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($arg))) }
  '{"png":"' + $png + '"}'
}

$script:exeCache = @{}
function Get-Wins {
  $out = @()
  foreach ($l in [Win]::List()) {
    $p = $l.Split('|', 4)
    if ($p[3] -match '^(SynDesk|Program Manager|Settings)$' -and $p[2] -match 'Progman|Chrome_WidgetWin') { continue }
    if ($p[2] -match '^(Progman|WorkerW|Shell_TrayWnd|Shell_SecondaryTrayWnd|XamlExplorerHostIslandWindow|Windows.UI.Core.CoreWindow)$') { continue }
    $exe = ''
    if ($p[2] -ne 'ApplicationFrameWindow') { $pp = [int]$p[1]; if ($script:exeCache.ContainsKey($pp)) { $exe = $script:exeCache[$pp] } else { try { $exe = (Get-Process -Id $pp).Path } catch {}; $script:exeCache[$pp] = $exe } }
    $out += [ordered]@{ h = [int64]$p[0]; pid = [int]$p[1]; cls = $p[2]; title = $p[3]; exe = "$exe" }
  }
  ConvertTo-Json -InputObject @($out) -Compress -Depth 3
}

function Get-Recents {
  $res = @()
  foreach ($g in '{CEBFF5CD-ACE2-4F4F-9178-9926F41749EA}', '{F4E57C4B-2036-45F0-A9AB-443BCFE33D9F}') {
    $k = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\UserAssist\$g\Count"
    if (-not (Test-Path $k)) { continue }
    $key = Get-Item $k
    foreach ($n in $key.GetValueNames()) {
      $d = $key.GetValue($n); if ($d -isnot [byte[]] -or $d.Length -lt 68) { continue }
      $ft = [BitConverter]::ToInt64($d, 60); if ($ft -le 0) { continue }
      $cnt = [BitConverter]::ToUInt32($d, 4); $foc = [BitConverter]::ToUInt32($d, 12)
      $ms = [int64](([DateTime]::FromFileTimeUtc($ft) - [DateTime]'1970-01-01').TotalMilliseconds)
      $res += [ordered]@{ n = (Rot13 $n); c = $cnt; f = $foc; t = $ms }
    }
  }
  $res = $res | Where-Object { $_.n -notmatch '^UEME_|SynDesk|electron|powershell|cmd\.exe|conhost|uninstall|setup|update|installer|msiexec|rundll32|Microsoft\.Windows\.(Explorer|Search)' } | Sort-Object { $_.t } -Descending | Select-Object -First 80
  ConvertTo-Json -InputObject @($res) -Compress -Depth 3
}

function Get-Bg {
  $o = @{}
  foreach ($p in Get-Process) { if ($p.Path -and $p.Path -notmatch '\\Windows\\|SynDesk|electron|\\WindowsApps\\Microsoft') { if (-not $o.ContainsKey($p.ProcessName)) { $o[$p.ProcessName] = $p.Path } } }
  ConvertTo-Json -InputObject @($o.GetEnumerator() | % { [ordered]@{ n = $_.Key; p = $_.Value } }) -Compress -Depth 3
}

function Get-ClaudeCpu {
  $s = 0.0; $n = 0
  foreach ($p in Get-Process -Name claude) { $s += $p.CPU; $n++ }
  "{`"cpu`":$([math]::Round($s,2).ToString([Globalization.CultureInfo]::InvariantCulture)),`"n`":$n}"
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($ParentPid -gt 0 -and -not (Get-Process -Id $ParentPid)) { break }
  $tab = $line.IndexOf("`t"); if ($tab -lt 0) { continue }
  $id = $line.Substring(0, $tab); $cmd = $line.Substring($tab + 1).Trim()
  $a = $cmd.Split(' ')
  $res = '{}'
  try {
    switch ($a[0]) {
      'status'  { $res = Get-Status }
      'vol'     { [Vol]::Set([int]$a[1]); if ([int]$a[1] -gt 0) { [Vol]::Mute($false) }; $res = '{"ok":true}' }
      'mute'    { [Vol]::Mute(-not [Vol]::Muted()); $res = '{"ok":true}' }
      'bright'  { $m = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods; if ($m) { [void](Invoke-CimMethod -InputObject @($m)[0] -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte][int]$a[1] }) }; $res = '{"ok":true}' }
      'radio'   { $kind = if ($a[1] -eq 'wifi') { 'WiFi' } else { 'Bluetooth' }; $r = GetRadios | ? { $_.Kind -eq $kind } | select -First 1; $st = 'none'; if ($r) { $st = "$(Await ($r.SetStateAsync($(if ($a[2] -eq 'on') { 'On' } else { 'Off' }))) ([Windows.Devices.Radios.RadioAccessStatus]))" }; $res = "{`"status`":`"$st`"}" }
      'wins'    { $res = Get-Wins }
      'act'     { [Win]::Activate([int64]$a[1]); $res = '{"ok":true}' }
      'pin'     { [Win]::Pin([int64]$a[1]); $res = '{"ok":true}' }
      'close'   { [Win]::Close([int64]$a[1]); $res = '{"ok":true}' }
      'recents' { $res = Get-Recents }
      'claude'  { $res = Get-ClaudeCpu }
      'guard'   { $res = '{"down":' + ([Guard]::Down()).ToString().ToLower() + ',"full":' + ([Guard]::Full()).ToString().ToLower() + '}' }
      'winkey'  { [Guard]::WinKey([byte][char]$a[1].ToUpper()); $res = '{"ok":true}' }
      'bg'      { $res = Get-Bg }
      'icon'    { $res = Get-Ico $a[1] $a[2] }
      'gpu'     { $v = 0; try { $v = [math]::Min(100, [int]((Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -EA Stop | ? Name -match 'engtype_3D' | measure UtilizationPercentage -Sum).Sum)) } catch {}; $res = '{"gpu":' + $v + '}' }
      'ping'    { $res = '{"ok":true}' }
    }
  } catch { $res = '{"error":"' + ($_.Exception.Message -replace '["\\\r\n]', ' ') + '"}' }
  [Console]::Out.WriteLine("$id`t$res"); [Console]::Out.Flush()
}

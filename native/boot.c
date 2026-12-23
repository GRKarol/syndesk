// SynDeskBoot: maly program startowy SynDeska dla Windows. Jeden proces zamiast kilku skryptow PowerShell i VBS.
//   --boot            start przy logowaniu: zaslona z tapeta, SynDesk, pilnowanie paska zadan
//   --shell           to samo jako powloka konta (wpis Shell w HKCU): zaslona stoi, zanim wstanie Eksplorator
//   --guard PID       SynDesk uruchomiony recznie: pilnowanie paska i ikon; gdy straznik juz dziala, tylko odswieza jego ustawienia
//   --restore         oddaje pasek i ikony, konczy straznika
//   --shell-on 1|2    wlacza wpis (1 = Eksplorator wstaje pod zaslona, 2 = bez Eksploratora), --shell-off, --shell-status
//   --data FOLDER     folder danych (domyslnie %APPDATA%\SynDesk)
// Zasada: kazda watpliwosc konczy sie zwyklym Eksploratorem i wylaczeniem trybu powloki.
#ifndef UNICODE
#define UNICODE
#define _UNICODE
#endif
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <shellapi.h>
#include <wtsapi32.h>
#include <stdio.h>
#include <stdarg.h>

#ifdef SYN_TEST   // proby poza Windows: wlasne nazwy okien i pytanie o stan paska wprost do atrapy
#define TRAY L"TestTrayWnd"
#define TRAY2 L"TestTrayWnd2"
#else
#define TRAY L"Shell_TrayWnd"
#define TRAY2 L"Shell_SecondaryTrayWnd"
#endif
#define CLS L"SynDeskBootWnd"
#define WM_RELOAD (WM_APP + 1)
#define WM_RESTORE (WM_APP + 2)
#define WM_READY (WM_APP + 3)
#define WM_FAIL (WM_APP + 4)
#define WM_DONE (WM_APP + 5)
#define T_FADE 1
#define T_LIMIT 2
#define KEY_WL L"Software\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon"
#define KEY_SR L"Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StuckRects3"

static wchar_t gData[MAX_PATH], gIni[MAX_PATH], gExe[MAX_PATH * 2], gApp[MAX_PATH * 2], gCover[MAX_PATH * 2], gExplorer[MAX_PATH], gKeyWl[200] = KEY_WL;
static int gHide, gIcons, gCurtain, gShell /* 0 zwykly start, 1 z Eksploratorem, 2 bez */, gBoot, gSafe;
static HWND gWnd, gCov; static HBITMAP gBmp; static int gBw, gBh, gAlpha = 255; static UINT gTbCreated;
static HANDLE gProc, gKick, gStop, gQuitEv; static void explorerAsync(void); static HANDLE gExT; static volatile LONG gRestoring, gFailed, gReady, gExplorerUp;
static HWINEVENTHOOK gHook; static CRITICAL_SECTION gCs; static ULONGLONG gT0;

/* ---------- drobiazgi ---------- */
static void path(wchar_t *o, const wchar_t *f) { _snwprintf(o, MAX_PATH, L"%s\\%s", gData, f); o[MAX_PATH - 1] = 0; }
static BOOL has(const wchar_t *f) { wchar_t p[MAX_PATH]; path(p, f); return GetFileAttributesW(p) != INVALID_FILE_ATTRIBUTES; }
static void del(const wchar_t *f) { wchar_t p[MAX_PATH]; path(p, f); DeleteFileW(p); }
static void put(const wchar_t *f, const char *s) { wchar_t p[MAX_PATH]; path(p, f); HANDLE h = CreateFileW(p, GENERIC_WRITE, FILE_SHARE_READ, 0, CREATE_ALWAYS, 0, 0); DWORD n; if (h != INVALID_HANDLE_VALUE) { WriteFile(h, s, (DWORD)strlen(s), &n, 0); CloseHandle(h); } }
static int get(const wchar_t *f, char *b, int max) { wchar_t p[MAX_PATH]; path(p, f); HANDLE h = CreateFileW(p, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, 0, OPEN_EXISTING, 0, 0); DWORD n = 0; if (h == INVALID_HANDLE_VALUE) return -1; ReadFile(h, b, max - 1, &n, 0); CloseHandle(h); b[n] = 0; return (int)n; }
static void lg(const char *fmt, ...) {
  char m[700], l[800]; va_list a; va_start(a, fmt); vsnprintf(m, sizeof m, fmt, a); va_end(a);
  SYSTEMTIME t; GetLocalTime(&t); int n = snprintf(l, sizeof l, "%04d-%02d-%02d %02d:%02d:%02d.%03d +%llu ms %s\r\n", t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond, t.wMilliseconds, GetTickCount64() - gT0, m);
  wchar_t p[MAX_PATH]; path(p, L"boot.log"); WIN32_FILE_ATTRIBUTE_DATA d; EnterCriticalSection(&gCs);
  if (GetFileAttributesExW(p, GetFileExInfoStandard, &d) && d.nFileSizeLow > 80000) DeleteFileW(p);
  HANDLE h = CreateFileW(p, FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE, 0, OPEN_ALWAYS, 0, 0); DWORD w; if (h != INVALID_HANDLE_VALUE) { WriteFile(h, l, (DWORD)min(n, (int)sizeof l - 1), &w, 0); CloseHandle(h); } LeaveCriticalSection(&gCs);
}
static void out(const char *s) { DWORD n; HANDLE h = GetStdHandle(STD_OUTPUT_HANDLE); if (h && h != INVALID_HANDLE_VALUE) WriteFile(h, s, (DWORD)strlen(s), &n, 0); }
static void loadIni(void) {
  GetPrivateProfileStringW(L"boot", L"exe", L"", gExe, MAX_PATH * 2, gIni); GetPrivateProfileStringW(L"boot", L"app", L"", gApp, MAX_PATH * 2, gIni);
  GetPrivateProfileStringW(L"boot", L"cover", L"", gCover, MAX_PATH * 2, gIni); gHide = GetPrivateProfileIntW(L"boot", L"hide", 0, gIni); gIcons = GetPrivateProfileIntW(L"boot", L"icons", 0, gIni); gCurtain = GetPrivateProfileIntW(L"boot", L"curtain", 1, gIni);
}
// Harmonogram zadan uruchamia programy z niskim priorytetem procesora, dysku i pamieci. Podnosimy do zwyklego, SynDesk to dziedziczy.
static void normalPriority(void) {
  SetPriorityClass(GetCurrentProcess(), NORMAL_PRIORITY_CLASS); HMODULE n = GetModuleHandleW(L"ntdll.dll");
  typedef LONG(WINAPI * F)(HANDLE, ULONG, PVOID, ULONG); F f = (F)(void *)GetProcAddress(n, "NtSetInformationProcess"); ULONG io = 2, pg = 5; if (f) { f(GetCurrentProcess(), 33, &io, sizeof io); f(GetCurrentProcess(), 39, &pg, sizeof pg); }
}
static long long sinceLogon(void) {
  WTSINFOW *i = 0; DWORD n = 0; long long r = -1; if (WTSQuerySessionInformationW(WTS_CURRENT_SERVER_HANDLE, WTS_CURRENT_SESSION, WTSSessionInfo, (LPWSTR *)&i, &n) && i) { if (n >= sizeof *i && i->LogonTime.QuadPart) { FILETIME f; GetSystemTimeAsFileTime(&f); r = ((((long long)f.dwHighDateTime << 32) | f.dwLowDateTime) - i->LogonTime.QuadPart) / 10000; } WTSFreeMemory(i); } return r;
}

/* ---------- wpis powloki ---------- */
static BOOL shellGet(wchar_t *v, DWORD cb) { v[0] = 0; return RegGetValueW(HKEY_CURRENT_USER, gKeyWl, L"Shell", RRF_RT_REG_SZ, 0, v, &cb) == ERROR_SUCCESS; }
static BOOL shellOurs(const wchar_t *v) { return wcsstr(v, L"SynDeskBoot.exe\" --shell") || (wcsstr(v, L"\\shell.ps1") && wcsstr(v, L"-Mode launch")); }
static BOOL shellFree(const wchar_t *v) { size_t n = wcslen(v); return !n || (n >= 12 && !_wcsicmp(v + n - 12, L"explorer.exe")); }
static BOOL shellSet(int mode) {
  wchar_t me[MAX_PATH], v[MAX_PATH + 20], c[600]; GetModuleFileNameW(0, me, MAX_PATH); if (wcspbrk(me, L",\"%")) return FALSE;   // Winlogon dzieli wartosc po przecinkach
  _snwprintf(v, MAX_PATH + 20, L"\"%s\" --shell", me); HKEY k; if (RegCreateKeyExW(HKEY_CURRENT_USER, gKeyWl, 0, 0, 0, KEY_SET_VALUE, 0, &k, 0)) return FALSE;
  RegSetValueExW(k, L"Shell", 0, REG_SZ, (BYTE *)v, (DWORD)((wcslen(v) + 1) * 2)); RegFlushKey(k); RegCloseKey(k); char m[4]; snprintf(m, 4, "%d", mode); put(L"shell.mode", m); return shellGet(c, sizeof c) && !wcscmp(c, v);
}
static void shellClear(BOOL forget) { wchar_t v[600]; HKEY k; if (shellGet(v, sizeof v) && shellOurs(v) && !RegOpenKeyExW(HKEY_CURRENT_USER, gKeyWl, 0, KEY_SET_VALUE, &k)) { RegDeleteValueW(k, L"Shell"); RegFlushKey(k); RegCloseKey(k); } if (forget) del(L"shell.mode"); }

/* ---------- pasek zadan i ikony ---------- */
#ifdef SYN_TEST
static int tbState(void) { return (int)SendMessageW(FindWindowW(TRAY, 0), WM_APP + 99, 0, 0); }
static void tbSet(int s) { SendMessageW(FindWindowW(TRAY, 0), WM_APP + 98, s, 0); }
#else
static int tbState(void) { APPBARDATA d = {sizeof d}; d.hWnd = FindWindowW(TRAY, 0); if (!d.hWnd || IsHungAppWindow(d.hWnd)) return 0; return (int)SHAppBarMessage(ABM_GETSTATE, &d); }
static void tbSet(int s) { APPBARDATA d = {sizeof d}; d.hWnd = FindWindowW(TRAY, 0); if (!d.hWnd || IsHungAppWindow(d.hWnd)) return; d.lParam = s; SHAppBarMessage(ABM_SETSTATE, &d); }
#endif
static BOOL isBar(HWND h) { wchar_t c[40]; return GetClassNameW(h, c, 40) && (!wcscmp(c, TRAY) || !wcscmp(c, TRAY2)); }
static BOOL CALLBACK barCb(HWND h, LPARAM show) { if (isBar(h) && !!IsWindowVisible(h) != !!show) ShowWindowAsync(h, show ? SW_SHOW : SW_HIDE); return TRUE; }
static void bars(BOOL show) { EnumWindows(barCb, show); }
static BOOL CALLBACK defCb(HWND h, LPARAM r) { HWND d = FindWindowExW(h, 0, L"SHELLDLL_DefView", 0); if (d) { *(HWND *)r = d; return FALSE; } return TRUE; }
static void icons(BOOL show) { HWND d = 0; EnumWindows(defCb, (LPARAM)&d); HWND l = d ? FindWindowExW(d, 0, L"SysListView32", 0) : 0; if (l && !!IsWindowVisible(l) != !!show) ShowWindowAsync(l, show ? SW_SHOW : SW_HIDE); }
// autoukrywanie tylko w pamieci Eksploratora; rejestr od razu dostaje z powrotem pierwotna wartosc (pliki zgodne z taskbar.ps1)
static BOOL autoHide(BOOL on, int tries) { HWND t = FindWindowW(TRAY, 0); if (!t || IsHungAppWindow(t)) return FALSE; for (int n = 0; n < tries; n++) { int c = tbState(); if (!!(c & 1) == on) return TRUE; tbSet(on ? c | 1 : c & ~1); for (int i = 0; i < 7; i++) { Sleep(100); if (!!(tbState() & 1) == on) return TRUE; } } return FALSE; }
static void srSave(void) { BYTE b[512]; DWORD n = sizeof b; char h[1030]; if (RegGetValueW(HKEY_CURRENT_USER, KEY_SR, L"Settings", RRF_RT_REG_BINARY, 0, b, &n)) return; for (DWORD i = 0; i < n; i++) sprintf(h + 2 * i, "%02x", b[i]); put(L"stuckrects.orig", h); }
static void srBack(void) { char h[1100]; BYTE b[520]; int n = get(L"stuckrects.orig", h, sizeof h) / 2, k = 0; HKEY r; if (n <= 0) return; for (int i = 0; i < n; i++) { unsigned v; if (sscanf(h + 2 * i, "%2x", &v) != 1) break; b[k++] = (BYTE)v; } if (k > 8 && !RegOpenKeyExW(HKEY_CURRENT_USER, KEY_SR, 0, KEY_SET_VALUE, &r)) { RegSetValueExW(r, L"Settings", 0, REG_BINARY, b, k); RegCloseKey(r); } }
static void tbRestore(void) {
  lg("oddaje pasek, stan=%d znacznik=%d", tbState(), has(L"autohide.mem")); bars(TRUE); icons(TRUE);
  if (has(L"autohide.mem")) { BOOL ok = autoHide(FALSE, 5); Sleep(250); if (ok && (tbState() & 1)) ok = autoHide(FALSE, 2); srBack(); if (ok) { del(L"autohide.mem"); del(L"stuckrects.orig"); } else lg("UWAGA: autoukrywanie dalej wlaczone, znacznik zostaje"); }
  bars(TRUE); lg("pasek oddany, stan=%d", tbState());
}
static void tbHide(void) {
  if (!FindWindowW(TRAY, 0)) return; bars(FALSE);
  if (!(tbState() & 1)) { if (!has(L"autohide.mem")) { srSave(); put(L"autohide.mem", "x"); } autoHide(TRUE, 1); Sleep(300); srBack(); bars(FALSE); }
}
static void CALLBACK onShow(HWINEVENTHOOK k, DWORD e, HWND h, LONG o, LONG c, DWORD t, DWORD ms) { (void)k; (void)e; (void)c; (void)t; (void)ms; if (o == OBJID_WINDOW && h && gHide && !gRestoring && isBar(h)) ShowWindowAsync(h, SW_HIDE); }
// osobny watek, bo Eksplorator potrafi odpowiadac z opoznieniem, a zaslona ma sie plynnie rysowac
static DWORD WINAPI tbLoop(void *x) {
  (void)x; int was = 0, wasI = 0; ULONGLONG goneAt = 0; HANDLE w[2] = {gStop, gKick}; BOOL first = TRUE;
  for (;;) {
    BOOL up = FindWindowW(TRAY, 0) != 0;
    if (up && has(L"autohide.mem") && first && !gHide) tbRestore();   // poprzednim razem nie udalo sie oddac paska
    if (up) first = FALSE;
    if (gShell == 1 && gExplorerUp && !gRestoring) { if (up) goneAt = 0; else if (!goneAt) goneAt = GetTickCount64(); else if (GetTickCount64() - goneAt > 6000) { goneAt = 0; lg("Eksplorator zniknal, uruchamiam"); if (gExT && WaitForSingleObject(gExT, 0) == WAIT_OBJECT_0) { CloseHandle(gExT); gExT = 0; } explorerAsync(); } }
    if (gHide) { tbHide(); was = 1; } else if (was) { tbRestore(); was = 0; if (gIcons) icons(FALSE); }
    if (gIcons) { icons(FALSE); wasI = 1; } else if (wasI) { icons(TRUE); wasI = 0; }
    // po starcie Eksplorator stawia pasek i ikony na raty, wiec przez chwile patrzymy gesto, potem raz na 5 s na wszelki wypadek
    DWORD wait = GetTickCount64() - gT0 < 60000 ? (up ? 700 : 60) : 5000, r = WaitForMultipleObjects(2, w, FALSE, wait); if (r == WAIT_OBJECT_0) break;
  }
  if (gRestoring) tbRestore(); SetEvent(gQuitEv); return 0;
}

/* ---------- Eksplorator ---------- */
static BOOL startExplorer(void) {
  // wpis znika PRZED startem: z obcym wpisem Shell Eksplorator otwiera tylko okno folderu, bez pulpitu i paska
  shellClear(FALSE); wchar_t v[600]; if (shellGet(v, sizeof v) && shellOurs(v)) lg("UWAGA: wpisu nie da sie zdjac");
  for (int i = 0; i < 3; i++) {
    wchar_t c[MAX_PATH + 4]; _snwprintf(c, MAX_PATH + 4, L"\"%s\"", gExplorer); STARTUPINFOW s = {sizeof s}; PROCESS_INFORMATION p; if (CreateProcessW(gExplorer, c, 0, 0, FALSE, CREATE_UNICODE_ENVIRONMENT, 0, 0, &s, &p)) { CloseHandle(p.hThread); CloseHandle(p.hProcess); } else lg("explorer: blad %lu", GetLastError());
    for (int k = 0; k < 600; k++) { Sleep(20); if (FindWindowW(TRAY, 0)) { if (gHide && !gRestoring && !gFailed) bars(FALSE); InterlockedExchange(&gExplorerUp, 1); SetEvent(gKick); lg("Eksplorator dziala"); return TRUE; } }
  }
  lg("pasek Eksploratora sie nie pojawil"); return FALSE;
}
static DWORD WINAPI explorerThread(void *x) { (void)x; if (startExplorer() && !gFailed) { Sleep(3000); if (!gFailed && has(L"shell.mode") && !shellSet(gShell)) lg("wpis powloki nie wrocil: nastepny start bedzie zwykly"); } return 0; }
static void explorerAsync(void) { if (!gExT) gExT = CreateThread(0, 0, explorerThread, 0, 0, 0); }

/* ---------- zaslona ---------- */
typedef int(WINAPI *GPs)(ULONG_PTR *, const void *, void *); typedef int(WINAPI *GPf)(const wchar_t *, void **); typedef int(WINAPI *GPh)(void *, HBITMAP *, DWORD);
static void loadCover(void) {
  if (!gCover[0]) return; HMODULE g = LoadLibraryW(L"gdiplus.dll"); if (!g) return; struct { UINT32 v; void *cb; BOOL a, b; } in = {1, 0, FALSE, FALSE}; ULONG_PTR tok; void *im = 0;
  GPs st = (GPs)(void *)GetProcAddress(g, "GdiplusStartup"); GPf fr = (GPf)(void *)GetProcAddress(g, "GdipCreateBitmapFromFile"); GPh hb = (GPh)(void *)GetProcAddress(g, "GdipCreateHBITMAPFromBitmap");
  if (st && fr && hb && !st(&tok, &in, 0) && !fr(gCover, &im) && im) { hb(im, &gBmp, 0xff08080c); BITMAP b; if (gBmp && GetObjectW(gBmp, sizeof b, &b)) { gBw = b.bmWidth; gBh = b.bmHeight; } }
}
static LRESULT CALLBACK covProc(HWND h, UINT m, WPARAM w, LPARAM l) {
  if (m == WM_ERASEBKGND) return 1; if (m == WM_SETCURSOR) { SetCursor(LoadCursorW(0, IDC_ARROW)); return 1; } if (m == WM_MOUSEACTIVATE) return MA_NOACTIVATE;
  if (m == WM_LBUTTONDOWN && !gShell) { lg("zaslona: klik"); gAlpha = 40; SetTimer(gWnd, T_FADE, 15, 0); return 0; }
  if (m == WM_PAINT) { PAINTSTRUCT p; HDC d = BeginPaint(h, &p); RECT r; GetClientRect(h, &r);
    if (gBmp) { HDC s = CreateCompatibleDC(d); HGDIOBJ o = SelectObject(s, gBmp); if (gBw == r.right && gBh == r.bottom) BitBlt(d, 0, 0, gBw, gBh, s, 0, 0, SRCCOPY); else { double k = max((double)r.right / gBw, (double)r.bottom / gBh); int cw = (int)(r.right / k), ch = (int)(r.bottom / k); SetStretchBltMode(d, HALFTONE); SetBrushOrgEx(d, 0, 0, 0); StretchBlt(d, 0, 0, r.right, r.bottom, s, (gBw - cw) / 2, (gBh - ch) / 2, cw, ch, SRCCOPY); } SelectObject(s, o); DeleteDC(s); }
    else { HBRUSH b = CreateSolidBrush(RGB(8, 8, 12)); FillRect(d, &r, b); DeleteObject(b); } EndPaint(h, &p); return 0; }
  return DefWindowProcW(h, m, w, l);
}
static void coverShow(void) {
  loadCover(); WNDCLASSW c = {0}; c.lpfnWndProc = covProc; c.hInstance = GetModuleHandleW(0); c.lpszClassName = L"SynDeskCover"; RegisterClassW(&c);
  gCov = CreateWindowExW(WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_LAYERED | WS_EX_NOACTIVATE, L"SynDeskCover", L"SynDesk", WS_POPUP, 0, 0, GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN), 0, 0, c.hInstance, 0);
  SetLayeredWindowAttributes(gCov, 0, 255, LWA_ALPHA); ShowWindow(gCov, SW_SHOWNOACTIVATE); UpdateWindow(gCov); lg("zaslona stoi, od zalogowania %lld ms", sinceLogon());
}

/* ---------- SynDesk ---------- */
// Po zimnym starcie Electron doczytuje swoje pliki malymi kawalkami i to jest najdluzsza czesc. Jedno ciagle czytanie z wyprzedzeniem jest duzo szybsze.
static DWORD WINAPI warm(void *x) {
  (void)x; static wchar_t dir[MAX_PATH * 2], f[MAX_PATH * 3]; wcscpy(dir, gExe); wchar_t *q = wcsrchr(dir, '\\'); if (!q) return 0; *q = 0; ULONGLONG t = GetTickCount64(), sum = 0; const DWORD N = 1 << 20; char *b = VirtualAlloc(0, N, MEM_COMMIT, PAGE_READWRITE); if (!b) return 0;
  const wchar_t *names[] = {0, L"icudtl.dat", L"v8_context_snapshot.bin", L"snapshot_blob.bin", L"resources.pak", L"chrome_100_percent.pak", L"ffmpeg.dll", L"libEGL.dll", L"libGLESv2.dll", L"d3dcompiler_47.dll"};
  for (int i = 0; i < (int)(sizeof names / sizeof *names) && sum < 500u * N; i++) { if (names[i]) _snwprintf(f, MAX_PATH * 3, L"%s\\%s", dir, names[i]); else wcscpy(f, gExe);
    HANDLE h = CreateFileW(f, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE, 0, OPEN_EXISTING, FILE_FLAG_SEQUENTIAL_SCAN, 0); DWORD n; if (h == INVALID_HANDLE_VALUE) continue; while (ReadFile(h, b, N, &n, 0) && n) { sum += n; if (gReady || gRestoring) break; } CloseHandle(h); if (gReady || gRestoring) break; }
  VirtualFree(b, 0, MEM_RELEASE); lg("pliki programu wczytane: %llu MB w %llu ms", sum >> 20, GetTickCount64() - t); return 0;
}
static BOOL startApp(void) {
  del(L"ready.flag"); del(L"quit.flag"); if (!gExe[0] || GetFileAttributesW(gExe) == INVALID_FILE_ATTRIBUTES || (gApp[0] && GetFileAttributesW(gApp) == INVALID_FILE_ATTRIBUTES)) { lg("nie ma programu"); return FALSE; }
  static wchar_t c[MAX_PATH * 5]; if (gApp[0]) _snwprintf(c, MAX_PATH * 5, L"\"%s\" \"%s\" --boot --covered%s", gExe, gApp, gShell == 2 ? L" --shell" : L""); else _snwprintf(c, MAX_PATH * 5, L"\"%s\" --boot --covered%s", gExe, gShell == 2 ? L" --shell" : L"");
  STARTUPINFOW s = {sizeof s}; PROCESS_INFORMATION p; wchar_t dir[MAX_PATH * 2]; wcscpy(dir, gExe); wchar_t *q = wcsrchr(dir, '\\'); if (q) *q = 0;
  if (!CreateProcessW(gExe, c, 0, 0, FALSE, ABOVE_NORMAL_PRIORITY_CLASS | CREATE_UNICODE_ENVIRONMENT, 0, dir, &s, &p)) { lg("SynDesk: blad %lu", GetLastError()); return FALSE; }
  CloseHandle(p.hThread); gProc = p.hProcess; char b[20]; snprintf(b, 20, "%lu", p.dwProcessId); put(L"syndesk.pid", b); lg("SynDesk uruchomiony, pid %s", b); return TRUE;
}
static DWORD WINAPI appLoop(void *x) {
  (void)x; int crash = 0; ULONGLONG lastCrash = 0;
  if (gBoot) CloseHandle(CreateThread(0, 0, warm, 0, 0, 0));
  if (gBoot && !startApp()) { PostMessageW(gWnd, WM_FAIL, 0, 0); return 0; }
  for (;;) {
    ULONGLONG t = GetTickCount64(); BOOL dead = FALSE;
    if (gBoot) { for (;;) { if (has(L"ready.flag")) { InterlockedExchange(&gReady, 1); SetPriorityClass(gProc, NORMAL_PRIORITY_CLASS); lg("SynDesk gotowy po %llu ms, od zalogowania %lld ms", GetTickCount64() - t, sinceLogon()); PostMessageW(gWnd, WM_READY, 0, 0); break; }
        if (WaitForSingleObject(gProc, 15) == WAIT_OBJECT_0) { dead = TRUE; break; } if (GetTickCount64() - t > 45000) { lg("brak gotowosci po 45 s"); PostMessageW(gWnd, WM_FAIL, 0, 0); if (gShell == 2) TerminateProcess(gProc, 1); break; } } }
    if (!dead) WaitForSingleObject(gProc, INFINITE);
    CloseHandle(gProc); gProc = 0; if (has(L"quit.flag")) { lg("SynDesk wylaczony"); PostMessageW(gWnd, WM_DONE, 0, 0); return 0; }
    if (GetTickCount64() - lastCrash > 600000) crash = 0; lastCrash = GetTickCount64(); crash++; lg("SynDesk zamknal sie bez pozegnania (%d)", crash);
    if (!gBoot || crash > 2) { PostMessageW(gWnd, gShell == 2 || (gShell && !gExplorerUp) ? WM_FAIL : WM_DONE, 0, 0); return 0; }
    // przy wylogowaniu Windows konczy tez ten proces, wiec dalej juz nie dojdzie
    Sleep(1500); if (!startApp()) { PostMessageW(gWnd, WM_FAIL, 0, 0); return 0; }
  }
}

/* ---------- okno glowne ---------- */
static void endApp(void);
static void finish(void) { if (InterlockedExchange(&gRestoring, 1)) return; if (gCov) { DestroyWindow(gCov); gCov = 0; } SetEvent(gStop); MSG m; while (MsgWaitForMultipleObjects(1, &gQuitEv, FALSE, 9000, QS_ALLINPUT) == WAIT_OBJECT_0 + 1) while (PeekMessageW(&m, 0, 0, 0, PM_REMOVE)) DispatchMessageW(&m); endApp(); PostQuitMessage(0); }
// program po "Wylacz" mial sie zamknac, a wisi: pasek jest juz oddany, wiec po chwili konczymy jego proces
static void endApp(void) { if (!has(L"quit.flag")) return; HANDLE p = gProc; if (p && WaitForSingleObject(p, 6000) == WAIT_TIMEOUT) { DWORD id = GetProcessId(p); HANDLE k = OpenProcess(PROCESS_TERMINATE, FALSE, id); lg("SynDesk nie konczy sie sam, zamykam pid %lu", id); if (k) { TerminateProcess(k, 0); CloseHandle(k); } } }
static void fail(const char *why) { if (InterlockedExchange(&gFailed, 1)) return; lg("powrot do zwyklego Windows: %s", why); if (gShell) { shellClear(TRUE); if (gExT) WaitForSingleObject(gExT, 15000); if (!FindWindowW(TRAY, 0)) startExplorer(); } del(L"shell.try"); gHide = gIcons = 0; finish(); }
static LRESULT CALLBACK proc(HWND h, UINT m, WPARAM w, LPARAM l) {
  if (m == gTbCreated && m) { SetEvent(gKick); return 0; }
  switch (m) {
  case WM_READY: del(L"shell.try"); if (gCov) SetTimer(h, T_FADE, 15, 0); if (gShell == 1) explorerAsync(); SetEvent(gKick); return 0;
  case WM_FAIL: fail("SynDesk nie wstal"); return 0;
  case WM_DONE: if (gShell == 2 || (gShell && !gExplorerUp)) fail("SynDesk wylaczony"); else finish(); return 0;
  case WM_RELOAD: loadIni(); if (w && !gBoot && !gProc) { gProc = OpenProcess(SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION, FALSE, (DWORD)w); } SetEvent(gKick); return 1;
  case WM_RESTORE: if (gShell && !gExplorerUp) fail("na prosbe"); else finish(); return 1;
  case WM_HOTKEY: fail("skrot Ctrl+Alt+Shift+E"); return 0;
  case WM_ENDSESSION: if (w) { lg("koniec sesji"); srBack(); ExitProcess(0); } return 0;
  case WM_TIMER:
    if (w == T_FADE) { gAlpha -= 18; if (gAlpha <= 0 || !gCov) { KillTimer(h, T_FADE); if (gCov) { DestroyWindow(gCov); gCov = 0; } if (gBmp) { DeleteObject(gBmp); gBmp = 0; } SetProcessWorkingSetSize(GetCurrentProcess(), (SIZE_T)-1, (SIZE_T)-1); } else SetLayeredWindowAttributes(gCov, 0, (BYTE)gAlpha, LWA_ALPHA); }
    if (w == T_LIMIT) { KillTimer(h, T_LIMIT); if (gCov && !gReady) { lg("zaslona: limit czasu"); SetTimer(h, T_FADE, 15, 0); if (gShell == 1) explorerAsync(); } }
    return 0;
  }
  return DefWindowProcW(h, m, w, l);
}
static HWND other(void) { return FindWindowW(CLS, gData); }   // tytul okna = folder danych, wiec kopia testowa ma swojego straznika

int WINAPI wWinMain(HINSTANCE hi, HINSTANCE a, LPWSTR b, int c) {
  (void)a; (void)b; (void)c; gT0 = GetTickCount64(); InitializeCriticalSection(&gCs); int n; wchar_t **v = CommandLineToArgvW(GetCommandLineW(), &n), *mode = n > 1 ? v[1] : L"--boot"; const wchar_t *arg = n > 2 ? v[2] : L"";
  GetEnvironmentVariableW(L"SYNDESK_DATA_DIR", gData, MAX_PATH); if (!gData[0]) { GetEnvironmentVariableW(L"APPDATA", gData, MAX_PATH - 10); wcscat(gData, L"\\SynDesk"); }
  GetWindowsDirectoryW(gExplorer, MAX_PATH - 20); wcscat(gExplorer, L"\\explorer.exe");
  for (int i = 1; i < n - 1; i++) { if (!wcscmp(v[i], L"--data")) wcsncpy(gData, v[i + 1], MAX_PATH - 1); if (!wcscmp(v[i], L"--test-key")) wcsncpy(gKeyWl, v[i + 1], 199); if (!wcscmp(v[i], L"--test-explorer")) wcsncpy(gExplorer, v[i + 1], MAX_PATH - 1); }
  CreateDirectoryW(gData, 0); path(gIni, L"boot.ini"); loadIni();

  if (!wcscmp(mode, L"--shell-status")) { wchar_t s[600]; char m[8] = ""; if (shellGet(s, sizeof s) && shellOurs(s)) { get(L"shell.mode", m, 8); out(m[0] == '2' ? "on2" : "on1"); } else if (has(L"shell.mode") && other()) { get(L"shell.mode", m, 8); out(m[0] == '2' ? "on2" : "on1"); } else out(shellFree(s) ? "off" : "other"); return 0; }
  if (!wcscmp(mode, L"--shell-off")) { shellClear(TRUE); del(L"shell.try"); wchar_t s[600]; shellGet(s, sizeof s); out(shellOurs(s) ? "error" : "off"); lg("tryb powloki wylaczony"); return 0; }
  if (!wcscmp(mode, L"--shell-on")) { wchar_t s[600]; shellGet(s, sizeof s); if (!shellFree(s) && !shellOurs(s)) { out("other"); return 0; } if (!gExe[0] || GetFileAttributesW(gExe) == INVALID_FILE_ATTRIBUTES) { out("path"); return 0; } del(L"shell.try"); BOOL ok = shellSet(arg[0] == '2' ? 2 : 1); if (!ok) shellClear(TRUE); out(ok ? "on" : "error"); lg("tryb powloki %ls: %s", arg, ok ? "wlaczony" : "blad"); return 0; }
  HWND o = other();
  BOOL starts = !wcscmp(mode, L"--boot") || !wcscmp(mode, L"--shell") || !wcscmp(mode, L"--guard");
  if (starts && !o) { unsigned long hsh = 5381; for (wchar_t *q = gData; *q; q++) hsh = hsh * 33 ^ towlower(*q); wchar_t mn[60]; _snwprintf(mn, 60, L"Local\\SynDeskBoot-%08lx", hsh); CreateMutexW(0, TRUE, mn);
    if (GetLastError() == ERROR_ALREADY_EXISTS) { for (int i = 0; i < 40 && !(o = other()); i++) Sleep(50); if (!o) { lg("drugi start %ls: pierwszy jeszcze sie rozkreca", mode); return 0; } } }
  if (!wcscmp(mode, L"--restore")) { lg("prosba o oddanie paska, straznik %s", o ? "dziala" : "nie dziala"); if (o) { DWORD pid = 0; GetWindowThreadProcessId(o, &pid); HANDLE p = OpenProcess(SYNCHRONIZE, FALSE, pid); AllowSetForegroundWindow(pid); PostMessageW(o, WM_RESTORE, 0, 0); if (p) { if (WaitForSingleObject(p, 9000) == WAIT_OBJECT_0) return 0; } } tbRestore(); return 0; }
  BOOL guard = !wcscmp(mode, L"--guard"); gBoot = !guard;
  if (o) { if (guard) { DWORD_PTR r; SendMessageTimeoutW(o, WM_RELOAD, _wtoi(arg), 0, SMTO_ABORTIFHUNG, 2000, &r); } return 0; }
  normalPriority(); SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);

  if (!wcscmp(mode, L"--shell")) {
    char m[8] = ""; get(L"shell.mode", m, 8); gShell = m[0] == '2' ? 2 : 1; const char *why = 0; lg("start jako powloka, tryb %d", gShell);
    if (has(L"shell.try")) why = "poprzedni start sie nie udal"; else if (GetSystemMetrics(SM_CLEANBOOT)) why = "tryb awaryjny"; else if (GetAsyncKeyState(VK_SHIFT) & 0x8000) gSafe = 1; else if (FindWindowW(TRAY, 0)) gShell = 0;
    if (why || gSafe) { lg("bez SynDeska: %s", why ? why : "Shift"); if (why) shellClear(TRUE); del(L"shell.try"); gFailed = !!why; startExplorer(); if (gSafe) { Sleep(3000); shellSet(gShell); } return 0; }
    if (gShell) put(L"shell.try", "1");
  } else lg("start %ls %ls", mode, arg);

  WNDCLASSW k = {0}; k.lpfnWndProc = proc; k.hInstance = hi; k.lpszClassName = CLS; RegisterClassW(&k); gTbCreated = RegisterWindowMessageW(L"TaskbarCreated");
  gWnd = CreateWindowExW(WS_EX_TOOLWINDOW, CLS, gData, WS_POPUP, 0, 0, 0, 0, 0, 0, hi, 0); gStop = CreateEventW(0, TRUE, FALSE, 0); gKick = CreateEventW(0, FALSE, FALSE, 0); gQuitEv = CreateEventW(0, TRUE, FALSE, 0);
  if (guard) { gProc = OpenProcess(SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION, FALSE, (DWORD)_wtoi(arg)); if (!gProc) { lg("nie ma procesu %ls", arg); return 0; } }
  CloseHandle(CreateThread(0, 0, appLoop, 0, 0, 0));   // SynDesk rusza rownolegle z wczytywaniem obrazu zaslony
  if (gBoot && (gCurtain || gShell)) { coverShow(); SetTimer(gWnd, T_LIMIT, gShell ? 45500 : 20000, 0); }
  if (gShell) RegisterHotKey(gWnd, 1, MOD_CONTROL | MOD_ALT | MOD_SHIFT | MOD_NOREPEAT, 'E');
  gHook = SetWinEventHook(EVENT_OBJECT_SHOW, EVENT_OBJECT_SHOW, 0, onShow, 0, 0, WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS); CloseHandle(CreateThread(0, 0, tbLoop, 0, 0, 0));
  MSG m; while (GetMessageW(&m, 0, 0, 0) > 0) { TranslateMessage(&m); DispatchMessageW(&m); } UnhookWinEvent(gHook); lg("koniec"); return 0;
}

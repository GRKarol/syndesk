// Warstwa systemu. Na Windows rozmowa z systemem idzie przez PowerShell i user32 (main.js), tu jest wszystko dla Linuksa i macOS.
// Funkcje, ktorych dany system nie ma, sa wylaczone, a okna pokazuja powod (WHY).
const CAPS = { taskbar: true, icons: true, lockWall: true, cursor: true, curtain: true, toasts: true, phone: true, glassApp: true, shell: true, wifi: true };
const OFF = {
  win32: {},
  linux: { taskbar: 0, icons: 0, lockWall: 0, cursor: 0, curtain: 0, toasts: 0, phone: 0, glassApp: 0, shell: 0 },
  darwin: { taskbar: 0, icons: 0, lockWall: 0, cursor: 0, curtain: 0, toasts: 0, phone: 0, glassApp: 0, shell: 0 }
};
const WHY = {
  taskbar: ['Tylko Windows. Panel albo Dock schowasz w ustawieniach swojego systemu.', 'Windows only. Hide the panel or the Dock in your system settings.'],
  icons: ['Tylko Windows. Tutaj pulpit SynDeska po prostu zakrywa ikony.', 'Windows only. Here the SynDesk desktop simply covers the icons.'],
  lockWall: ['Tylko Windows. Tło blokady ustawisz w ustawieniach systemu.', 'Windows only. Set the lock background in your system settings.'],
  cursor: ['Tylko Windows. Motyw kursora zmienisz w ustawieniach systemu.', 'Windows only. Change the pointer theme in your system settings.'],
  curtain: ['Tylko Windows. Tu nie ma czego zasłaniać po odblokowaniu.', 'Windows only. There is nothing to cover after unlocking here.'],
  toasts: ['Tylko Windows. Bateria i komunikaty SynDeska działają normalnie.', 'Windows only. Battery and SynDesk alerts work as usual.'],
  glassApp: ['Tylko Windows. Tutaj szkło zawsze bierze kolory z tapety.', 'Windows only. Here the glass always uses the wallpaper colours.'],
  shell: ['Tylko Windows.', 'Windows only.']
};
function capsOf(plat) { return { ...CAPS, ...Object.fromEntries(Object.entries(OFF[plat] || OFF.linux).map(([k, v]) => [k, !!v])) }; }
function load(plat, o) { return plat === 'win32' ? null : plat === 'darwin' ? require('./plat-mac')(o) : require('./plat-linux')(o); }
module.exports = { capsOf, load, WHY };

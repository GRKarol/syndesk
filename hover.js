// Kiedy panel boczny ma sie zamknac po odjechaniu myszka. Czysta logika, bez Electrona (testy: test/hover.test.js).
// Strefa panelu to caly pas od prawej krawedzi karty W LEWO, bez konca: krawedz ekranu, margines przy krawedzi
// i drugi monitor po lewej licza sie jako "nadal na panelu".
function inPanelZone(p, b, width) {
  if (p.x >= b.x + width) return false;
  if (p.x < b.x) return true;
  return p.y >= b.y - 1 && p.y <= b.y + b.height + 1;
}
// Odlicza czas od zjechania. Najpierw mysz musi wejsc na panel (otwarty skrotem nie znika od razu).
class LeaveTimer {
  constructor() { this.reset(); }
  reset() { this.entered = false; this.since = 0; }
  update(inside, now, delay) {
    if (inside) { this.entered = true; this.since = 0; return false; }
    if (!this.entered || !(delay > 0)) return false;
    if (!this.since) { this.since = now; return false; }
    if (now - this.since < delay) return false;
    this.since = now; return true;   // ponawiamy co "delay", bo panel moze odmowic (wpisany tekst, otwarty formularz)
  }
}
const inRect = (p, r) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
module.exports = { inPanelZone, LeaveTimer, inRect };

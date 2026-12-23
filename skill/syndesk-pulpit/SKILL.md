---
name: syndesk-pulpit
description: Układa pulpit SynDesk przez plik apply.json (widgety, tapeta, kolory szkła, skróty, rynki). Użyj, gdy ktoś prosi o ustawienie, zmianę albo zaprojektowanie pulpitu w SynDesku.
---

# Układanie pulpitu SynDesk

SynDesk co sekundę sprawdza, czy w jego folderze danych leży `apply.json`. Jeśli tak: robi kopię ustawień, sprawdza każde pole, ustawia to, co poprawne, kasuje plik i zapisuje `apply-result.json`.

Folder danych:
- Windows: `%APPDATA%\SynDesk`
- Linux: `~/.config/SynDesk`
- macOS: `~/Library/Application Support/SynDesk`

## Kolejność pracy
1. Zapisz `{}` do `apply.json`, poczekaj 3 sekundy, przeczytaj `apply-result.json`. W `info` jest rozdzielczość ekranu, lista programów, tapety, dozwolone widgety z opcjami i obecny układ. Brak pliku po 10 s = SynDesk nie działa, powiedz to i skończ.
2. Zadaj najwyżej trzy pytania: do czego służy komputer, co ma być widać od razu, spokojnie czy kolorowo. Jeśli człowiek już to napisał, nie pytaj.
3. Zapisz cały układ jednym plikiem. Najpierw do `apply.tmp`, potem zmień nazwę na `apply.json`.
4. Przeczytaj `apply-result.json`. Popraw to, co jest w `problems`, i wyślij jeszcze raz.
5. Napisz w dwóch zdaniach, co się zmieniło. Cofnięcie: Ustawienia, sekcja kopii, wpis „Przed apply.json”.

## Pola
Wszystkie są opcjonalne. Pole pominięte zostaje bez zmian, ale `layout` i `shortcuts` podmieniają całą listę.

| Pole | Wartość |
|---|---|
| `preset` | nazwa z `info.presets`. Gotowe wyglądy (niżej) ustawiają też tapetę, kolory i czcionki, pozostałe tylko układ |
| `layout` | lista widgetów, najwyżej 24 |
| `wallpaper` | pełna ścieżka do obrazu na tym komputerze |
| `dim` | przyciemnienie tapety 0–0.8 |
| `blur` | rozmycie tapety 0–30 |
| `position` | `left`, `center`, `right` |
| `lang` | `pl`, `en` |
| `city` | miasto do pogody, puste = wykryj |
| `ui.glass` | `alpha` 0–120, `blur` 0–30, `sheen` 0–150, `lens` 0–150, `sat` 80–260 |
| `ui.accent` | `{"mode":"wall"}` albo `{"mode":"fixed","color":"#8ab4ff"}` |
| `ui.text` | `auto`, `light`, `dark` |
| `ui.font` | czcionka paneli i widgetów: `system`, `outfit`, `manrope`, `barlow`, `jetbrains` |
| `ui.cover` | kolor z okładki utworu: `tone`, `full`, `off` |
| `anim.panel`, `anim.top` | `delay` 0–1000, `close` 0–3000, `dur` 80–700, `type` |
| `shortcuts` | lista `{"name":"…","steps":"…"}` |
| `markets` | np. `["btc","^spx","usdpln","y:CDR.WA"]` |
| `keys` | np. `{"panel":"Ctrl+Shift+F9"}` |
| `note` | tekst widgetu Notatka, do 600 znaków |
| `h12`, `tempF`, `weekSun`, `edgeOpen` | `true` / `false` |
| `depthAuto` | `true` / `false`, zegar za pierwszym planem tapety |
| `perf` | `auto`, `full`, `light` (tryb lekki dla słabszego komputera) |

Widget: `{"type":"clock","x":5,"y":9,"s":1,"o":{"style":"minimal"}}`. `x` i `y` to lewy górny róg w procentach ekranu, `s` to skala 0.4–3. Układ zapisuje się dla obecnego ekranu (`info.screen`), na innym ekranie skaluje się sam. Widgety, które na siebie nachodzą, SynDesk zmniejszy albo rozsunie.

Rozmiary przy `s` = 1 na ekranie 1920×1080, w pikselach: clock 470×310 (minimal 470×205, stack 470×345, mono 470×80, pill 420×120, giant 780×350, word 900×235, wide 1240×210, date 700×285), weather 190×105, wave 445×76, music 380×136, dock 780×130 (grid do 780×330), perf 260×108, market 300×166, shortcuts 490×100, cal 252×244, world 150×80, note 250×100, claude 165×38. `dock`, `music`, `wave`, `shortcuts`, `note` i `claude` mogą być tylko raz.

Opcje zegara w `o`: `style` (Minimalne: `minimal`, `split`, `vert`, `text`, `mono`, `word`, `wide`, `hand`; Duże i odważne: `giant`, `skew`, `line`, `over`, `post`, `echo`; Kolorowe kształty: `stack`, `tower`, `petal`, `tiles`; Szkło i ekran blokady: `lock`, `ice`, `pill`; Retro: `flip`, `seg`, `dots`, `tube`; Tarcze: `dial`, `geo`, `pilot`, `orbit`, `roman`; Z datą i pogodą: `date`, `week`, `arc`, `tick`, `day`), `font` (`Bahnschrift`, `Segoe`, `Mono`, `Serif`, `Black`, `Outfit`, `Manrope`, `Rubik`, `Barlow`, `Fraunces`, `Cormorant`, `JetBrains`, `Unbounded`, `Caveat`), `w` (grubość 200 do 900 co 100), `color` (`white` czyli domyślny, `cream`, `acc` albo `#rrggbb`), `c2` (drugi kolor `#rrggbb`), `grad` (gradient), `op` (widoczność 20 do 100), `lay` (`row`, `stack`), `wx` (pogoda w zegarze), `al` (`left`, `center`, `right`), `date`, `sec`, `day`, `depth`. SynDesk sam wykrywa pierwszy plan każdej tapety i chowa za nim zegar, jeśli ten stoi przy krawędzi góry, drzewa czy budynku i godzina jest dalej czytelna. `depth: false` wyłącza to dla jednego zegara, a ogólne `depthAuto: false` wyłącza dla wszystkich, także przy `depth: true`. Najlepiej wygląda styl `giant` zasłonięty od dołu w około jednej piątej. Dla `pill` i `tick` nie działa. Pogoda przyjmuje `al`: `left` albo `right`. Każdy widget przyjmuje `bg`: `glass`, `clear`, `dark`.

Kroki skrótu, każdy w osobnej linii: `url https://…`, `app Nazwa programu`, `open ścieżka`, `wait 2`. Nazwy programów bierz z `info.apps`.

## Gotowe wyglądy
Jeśli człowiek nie ma własnej wizji, zacznij od jednego z nich (`{"preset":"szczyt"}`) i dopasuj resztę.

| Nazwa | Jak wygląda |
|---|---|
| `szczyt` | wielki zegar za ośnieżoną granią, ciepły krem |
| `zorza` | zorza nad fiordem, cienki zegar |
| `swit` | mgła i skały o świcie, dzień tygodnia szeryfową czcionką |
| `wydmy` | ciemny piasek, wyśrodkowany napis |
| `zima` | jasna, oszczędna, ciemne napisy |
| `kosmos` | mgławica, zegar konsolowy, obciążenie i wykres |
| `miasto` | nocne wieżowce, zegar między nimi |
| `mgla` | złota mgła, duża data i kalendarz |

## Układ, który dobrze wygląda
- Policz prostokąty i sprawdź, że nic na siebie nie nachodzi i nic nie wychodzi poza ekran. Zostaw 3% marginesu.
- Od 3 do 7 widgetów. Środek ekranu zostaw pusty, jeśli tapeta ma tam główny motyw.
- Wyrównuj do wspólnych krawędzi: ta sama wartość `x` w kolumnie, ta sama `y` w rzędzie.
- Jasna tapeta: `dim` od 0.3 w górę. Ciemna: 0.1–0.25.

## Czego nie robić
- Nie edytuj `config.json`. Działający program go nadpisze.
- Nie wpisuj kroków `cmd`. SynDesk je odrzuci, polecenia systemowe dodaje tylko człowiek w panelu.
- Autostart, chowanie paska Windows i zastąpienie Eksploratora zmienia tylko człowiek w ustawieniach.
- Pliki na komputerze czytaj tylko wtedy, gdy człowiek o to prosi. Tapety z internetu pobieraj po jego zgodzie.

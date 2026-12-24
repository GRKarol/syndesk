# SynDesk

[![SynDesk: zapowiedź](docs/syndesk-intro.webp)](docs/syndesk-intro.mp4)

▶ [Cały film z dźwiękiem (57 s)](docs/syndesk-intro.mp4)

Pulpit ze szklanymi panelami: zegar, pogoda, muzyka, kalendarz, wykresy, pasek programów. Kolory bierze z tapety. Sam znajduje pierwszy plan zdjęcia i chowa za nim kawałek zegara. Z lewej krawędzi wysuwa się panel z wyszukiwarką, z górnej pasek z głośnością, Wi-Fi i zasilaniem.

**Instrukcje krok po kroku:** [INSTRUKCJA.md](INSTRUKCJA.md) (ręcznie, bez AI) i [INSTRUKCJA-AI.md](INSTRUKCJA-AI.md) (z asystentem AI).

![Szczyt](assets/looks/szczyt-pl.jpg) ![Miasto](assets/looks/miasto-pl.jpg)

Osiem gotowych wyglądów: tapeta, kolory, czcionki i układ dobrane razem, jedno kliknięcie w kreatorze albo w ustawieniach. Źródła i licencje tapet: [assets/walls/LICENCJE.md](assets/walls/LICENCJE.md).

## Co działa gdzie

| | Windows 11 | Linux (X11) | macOS |
|---|---|---|---|
| Pulpit, panele, widgety, wyszukiwarka, skróty | tak | tak | kod jest, niesprawdzone |
| Muzyka | tak | tak (MPRIS) | Spotify i Muzyka |
| Lista i przełączanie okien | tak | tak | programy, nie pojedyncze okna |
| Zasilanie | tak | tak (systemd) | tak |
| Powiadomienia innych programów, ekran blokady, kursor, chowanie paska | tak | nie | nie |

Funkcje, których system nie ma, są w ustawieniach wygaszone z podanym powodem. Na Waylandzie SynDesk uruchamia się przez XWayland i widzi tylko okna X11; tego trybu nikt jeszcze nie sprawdził.

## Instalacja

**Windows 11:** [SynDesk-Setup-1.6.7.exe](https://github.com/GRKarol/syndesk/releases/download/v1.6.7/SynDesk-Setup-1.6.7.exe). Instalator nie jest podpisany, więc SmartScreen pokaże ostrzeżenie: „Więcej informacji”, potem „Uruchom mimo to”.
**Linux i macOS:** gotowe paczki są na razie tylko w [wydaniu 1.6.3](https://github.com/GRKarol/syndesk/releases/tag/v1.6.3).
- Linux: `chmod +x SynDesk-*.AppImage` i uruchom. Bez FUSE: `APPIMAGE_EXTRACT_AND_RUN=1 ./SynDesk-….AppImage`.
- macOS 13+ (Apple Silicon): paczka nie ma podpisu Apple, pierwszy raz otwórz ją przez Ustawienia > Prywatność i ochrona.

Ze źródeł (Node 22): `npm ci`, potem `npm start`.

## Skróty

| | |
|---|---|
| Ctrl+Shift+F9 | panel boczny |
| Ctrl+Shift+F7 | górny pasek |
| Ctrl+Shift+F10 | ustawienia |
| Ctrl+Shift+F1 | ściągawka wszystkich skrótów |

Przyciski zasilania wyłączają **komputer**, po potwierdzeniu. Samego SynDeska wyłączasz w ustawieniach, z ikony w zasobniku, z panelu (`zakończ syndesk`) albo poleceniem z parametrem `--quit`. Gdyby pasek Windows nie wrócił, uruchom `Przywroc Windows.bat`.

## Niech AI ułoży Ci pulpit

Gotowy tekst do wklejenia i opis dla asystenta są w [INSTRUKCJA-AI.md](INSTRUKCJA-AI.md) oraz `skill/syndesk-pulpit/SKILL.md`. Asystent zapisuje tylko plik `apply.json`; SynDesk sprawdza każde pole i przed zmianą robi kopię ustawień.

## Pierwszy plan tapety

`depth.js` otwiera na chwilę ukryte okno o najniższym priorytecie, w którym mały model (Depth Anything V2 Small, 27 MB, Apache 2.0) liczy głębię zdjęcia. `depthmap.js` robi z niej do czterech masek, a pulpit wybiera taką, przy której godzina jest dalej czytelna. Wynik zostaje w folderze danych, w `depth`. Maski tapet z pakietu są gotowe w `assets/masks`. Licencje: [assets/walls/LICENCJE.md](assets/walls/LICENCJE.md).

## Start na Windows

`bin/SynDeskBoot.exe` (źródło w `native/boot.c`, budowanie: `native/build.sh`) startuje z Harmonogramu zadań przy zalogowaniu, od razu stawia zasłonę z Twoją tapetą, chowa pasek i uruchamia SynDeska. Pilnuje też, żeby pasek i ikony wróciły, gdy SynDesk padnie. Plik nie jest podpisany. Gdy go brakuje albo antywirus go zablokuje, SynDesk używa starszych skryptów `.ps1`.

Czasy: `boot.log` (ms od zalogowania) i `start.log` (jedna linia na uruchomienie, kolejne etapy) w folderze danych.

## SynDesk zamiast Eksploratora (wersja próbna)

Ustawienia > System. Domyślnie wyłączone. Po włączeniu Windows na tym jednym koncie uruchamia po zalogowaniu SynDeska zamiast Eksploratora. Są dwa warianty:

- **Eksplorator w tle** (domyślny): SynDesk zasłania ekran od pierwszej chwili, a Eksplorator wstaje pod spodem. Powiadomienia, ikony przy zegarze i menu Start działają.
- **bez Eksploratora**: lżej, ale bez paska zadań, menu Start i części programów ze Sklepu.

- Zmienia się jeden wpis w rejestrze konta (`HKCU\…\Winlogon`, `Shell`). Pliki systemowe zostają nietknięte.
- Powrót w każdej chwili: **Ctrl+Alt+Shift+E**. Eksplorator wraca, a wariant się wyłącza.
- Eksplorator wraca też sam, gdy SynDesk nie wstanie w 45 s, padnie dwa razy albo go wyłączysz.
- Ostatnia deska ratunku: Ctrl+Alt+Del > Menedżer zadań > Uruchom nowe zadanie > `Przywroc Windows.bat`.
- W wariancie bez Eksploratora programy z autostartu Windows mogą się nie uruchomić.

**Nie było to jeszcze uruchomione na prawdziwym Windowsie.** Pierwszy raz sprawdź na maszynie wirtualnej albo osobnym koncie. Antywirus może zgłosić ten wpis, bo szkodliwe programy używają tego samego miejsca.

## Prywatność

Nie ma konta, telemetrii ani reklam. Do sieci idą tylko:

- pogoda: open-meteo.com, a gdy nie wpiszesz miasta, także ipwho.is (przybliżone miejsce z adresu IP),
- kursy: Yahoo Finance i CoinGecko,
- okładka utworu, gdy odtwarzacz jej nie poda: tytuł i wykonawca idą do wyszukiwarki iTunes.

Treść powiadomień zostaje w pamięci i nie trafia do plików. Ustawienia leżą w folderze danych: `%APPDATA%\SynDesk`, `~/.config/SynDesk` albo `~/Library/Application Support/SynDesk`.

## Dla programisty

```text
npm test                      testy logiki (na Windows także skrypty PowerShell, na atrapach)
npm run smoke                 uruchamia program na pustym folderze danych i sprawdza okna
npm run dist:win              instalator (na Windows)
npm run dist:linux            AppImage
npm run dist:mac              dmg i zip (tylko na macOS)
```

`SYNDESK_POWER_DRY=1` zamienia zasilanie w sam wpis do logu; `npm run smoke` włącza to zawsze. `SYNDESK_DATA=folder` uruchamia kopię testową z osobnymi ustawieniami.

`.github/workflows/build.yml` buduje i sprawdza Windows x64, Linux x64 i macOS arm64. Startuje ręcznie albo po tagu `v*`, bo w prywatnym repo minuta Windows liczy się podwójnie, a macOS dziesięciokrotnie.

`SYNDESK_SAVER="ac=1,pct=40,dc=30"` podstawia atrapę oszczędzania energii (`saver.js`). `assoc.js` sprawdza, czy Windows ma program do pliku, zanim go otworzymy.

Kod systemu: `main.js` i pliki `.ps1` (Windows), `plat-linux.js` + `x11.js`, `plat-mac.js`. Co gdzie jest dostępne, mówi `plat.js`.

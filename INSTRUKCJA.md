# SynDesk krok po kroku

Instrukcja dla osoby, która ustawia wszystko sama. Jeśli wolisz zlecić to asystentowi AI, otwórz `INSTRUKCJA-AI.md`.

SynDesk zakłada na pulpit tapetę z zegarem, pogodą, muzyką i paskiem programów. Z lewej krawędzi ekranu wysuwa się panel z wyszukiwarką, z górnej pasek z głośnością, Wi-Fi i zasilaniem. Nie zmienia plików systemu i da się go wyłączyć jednym przyciskiem.

Stan na wersję 1.6.1: Windows 11 to główny system, Linux działa w środowisku X11, a wersja na macOS nie była jeszcze uruchomiona na prawdziwym Macu.

## 1. Instalacja

Wybierz swój system. Jeśli masz folder ze źródłami zamiast gotowej paczki, przejdź do punktu „Uruchomienie ze źródeł”.

### Windows 11

1. Uruchom `SynDesk-Setup-1.6.1.exe`.
2. Instalator nie jest podpisany, więc Windows może pokazać okno „System Windows ochronił ten komputer”. Kliknij **Więcej informacji**, potem **Uruchom mimo to**. Zrób to tylko wtedy, gdy masz plik z zaufanego źródła.
3. Instalator nie zadaje pytań i nie potrzebuje praw administratora. Po chwili SynDesk otworzy się sam.

Później uruchomisz go z menu Start, wpisując `SynDesk`.

### Linux

1. Otwórz terminal w folderze z pobranym plikiem.
2. Nadaj plikowi prawo do uruchamiania: `chmod +x SynDesk-1.6.1-*.AppImage`
3. Uruchom go: `./SynDesk-1.6.1-x86_64.AppImage` (na procesorze ARM plik ma w nazwie `arm64`).
4. Jeśli zobaczysz błąd o FUSE, uruchom tak: `APPIMAGE_EXTRACT_AND_RUN=1 ./SynDesk-1.6.1-x86_64.AppImage`

Trzymaj plik w stałym miejscu, na przykład w `~/Aplikacje`. Autostart zapamiętuje jego ścieżkę, więc po przeniesieniu trzeba go wyłączyć i włączyć ponownie.

W sesji Wayland SynDesk uruchamia się przez XWayland i widzi tylko część okien. Jeśli coś działa źle, wybierz na ekranie logowania sesję „Xorg” albo „X11”.

### macOS 13 lub nowszy

1. Otwórz plik `.dmg` i przeciągnij SynDesk do folderu Aplikacje. Z pliku `.zip` najpierw go rozpakuj, potem przenieś do Aplikacji.
2. Program nie ma podpisu Apple, dlatego pierwsze uruchomienie zostanie zablokowane. Otwórz SynDesk, zamknij komunikat, wejdź w **Ustawienia systemowe > Prywatność i ochrona**, przewiń na dół i kliknij **Otwórz mimo to**.
3. Jeśli system pisze, że program jest uszkodzony, otwórz Terminal i wpisz po kolei:

   ```text
   xattr -cr /Applications/SynDesk.app
   codesign --force --deep -s - /Applications/SynDesk.app
   ```

   Pierwsze polecenie zdejmuje znacznik pliku pobranego z internetu, drugie podpisuje program lokalnie na tym komputerze. Wpisuj je tylko dla kopii z zaufanego źródła.
4. System zapyta o dostęp do folderów Biurko, Dokumenty i Pobrane (wyszukiwarka plików) oraz o sterowanie programami Spotify, Muzyka i System Events (muzyka i zasilanie). Możesz odmówić, wtedy nie zadziała tylko dana funkcja.

### Uruchomienie ze źródeł

Potrzebujesz Node.js 22 lub nowszego ze strony nodejs.org. W terminalu, w folderze SynDeska:

```text
npm ci
npm start
```

Własny instalator zbudujesz poleceniem `npm run dist:win`, `npm run dist:linux` albo `npm run dist:mac`, każde na odpowiednim systemie. Gotowy plik trafi do folderu `dist`. Na Windows możesz zamiast tego kliknąć dwa razy `build-installer.bat`.

## 2. Pierwsze uruchomienie

Otworzy się kreator. Ma trzy strony.

1. **Wybierz swój pulpit.** U góry są gotowe wyglądy. Kliknij jeden, a tapeta, kolory, czcionki i układ zmienią się od razu. Niżej są same układy, które zostawiają obecną tapetę, oraz lista tapet. Język zmienisz w prawym górnym rogu.
2. **Jak ma działać.** Wybierz, czy panele mają się otwierać po najechaniu na krawędź, czy pokazywać powiadomienia u góry ekranu i czy SynDesk ma startować razem z systemem. Na Windows są tu też dwa przełączniki, które chowają pasek zadań i ikony pulpitu. Oba są na początku włączone. Jeśli wolisz zostawić pasek Windows, wyłącz je teraz.
3. **Gotowe.** Lista skrótów klawiszowych. Kliknij **Zacznij**.

Przycisk **Pomiń** kończy kreator od razu, z ustawieniami, które są widoczne. Kreator otworzysz ponownie w ustawieniach: **System > Kreator pierwszego uruchomienia**.

## 3. Codzienna obsługa

| Co chcesz zrobić | Jak |
|---|---|
| Otworzyć panel boczny | mysz do lewej krawędzi ekranu albo Ctrl+Shift+F9 |
| Znaleźć program lub plik | otwórz panel boczny i pisz, Enter otwiera |
| Otworzyć górny pasek | mysz do środka górnej krawędzi albo Ctrl+Shift+F7 |
| Zmienić tapetę na następną | Ctrl+Shift+F8 |
| Otworzyć ustawienia | Ctrl+Shift+F10 |
| Ukryć lub pokazać pulpit SynDeska | Ctrl+Shift+F11 |
| Zobaczyć wszystkie skróty | Ctrl+Shift+F1 |

Klawisz Esc zamyka panel, pasek i ściągawkę. Na laptopach klawisze F często działają dopiero razem z klawiszem Fn, na Macu prawie zawsze. Każdy skrót zmienisz w ustawieniach, w sekcji **Skróty klawiszowe**.

Przycisk zasilania w panelu i na pasku wyłącza **cały komputer**. Najpierw pojawia się pytanie.

## 4. Dopasowanie do siebie

### Wygląd

Otwórz ustawienia. Pierwsza sekcja, **Wyglądy i układy**, ma dwie części:

- **Gotowe wyglądy** zmieniają wszystko naraz: tapetę, kolory, czcionki i układ. Na Windows część z nich zmienia też kursor.
- **Układy i Twoje presety** zmieniają rozmieszczenie widgetów i szkło, a tapeta zostaje.

Własną tapetę dodasz w sekcji **Tapeta**, przyciskiem **Dodaj obrazy…**. Po zmianie tapety kolory dobierają się do niej same. Jeśli chcesz stały kolor, w sekcji **Szkło i motyw** ustaw **Kolor motywu** na **Własny**. W tej samej sekcji są przezroczystość szkła, rozmycie, kolor napisów i czcionka.

### Widgety

1. Kliknij prawym przyciskiem pusty fragment pulpitu i wybierz **Edytuj pulpit**.
2. U góry pojawi się pasek z widgetami. Kliknij nazwę, żeby dodać widget.
3. Przeciągnij widget w wybrane miejsce. Po najechaniu na niego pojawiają się przyciski: minus i plus zmieniają rozmiar, koło zębate otwiera opcje, krzyżyk usuwa.
4. Zegar ma 35 stylów, od cienkich cyfr przez tarcze i klapki po bilet z pogodą. Kliknij zębatkę przy zegarze w edycji pulpitu albo otwórz ustawienia, sekcja **Zegar**. Podgląd pokazuje każdy styl na Twojej tapecie, jedno kliknięcie go ustawia.
   - Pod galerią są: czcionka (14), grubość, rozmiar, kolor, drugi kolor, gradient, widoczność, układ cyfr obok siebie albo jedna nad drugą, wyrównanie, sekundy, data, dzień tygodnia i pogoda. Widać tylko te, które dany styl obsługuje.
   - Po zmianie stylu kolor, sekundy i data zostają. Czcionka, grubość i układ wracają do domyślnych nowego stylu.
   - Masz kilka zegarów? W ustawieniach wybierzesz, który zmieniasz.
5. Kliknij **Gotowe**.

Przycisk **Dopasuj do tapety** rozmieści widgety sam, w spokojnych miejscach obrazu.

### Inny ekran albo rozdzielczość
Układ zmniejsza się i powiększa razem z ekranem, a widgety na siebie nie nachodzą. SynDesk pamięta, na jakim ekranie układ powstał, więc po powrocie na większy ekran wszystko wraca na swoje miejsce. Widget puszczony na innym odsuwa się w najbliższe wolne miejsce.

### Zegar za pierwszym planem

SynDesk sam znajduje na tapecie górę, drzewo, budynek, zwierzę albo osobę i chowa za nimi kawałek zegara. Działa to też na Twoich zdjęciach. Nową tapetę liczy raz, w tle, przez kilka do kilkunastu sekund. Zdjęcie nie opuszcza komputera.

- Efekt widać tylko wtedy, gdy zegar stoi przy krawędzi takiego kształtu. Żeby nie szukać miejsca ręcznie, otwórz ustawienia, sekcję **System**, i w wierszu **Zegar za pierwszym planem tapety** kliknij **Ustaw zegar**.
- Jeśli tapeta nie ma wyraźnego pierwszego planu albo godzina byłaby nieczytelna, zegar zostaje z przodu.
- Przełącznik w tym samym wierszu włącza i wyłącza efekt dla wszystkich zegarów. Dla jednego zegara zmienisz to w jego opcjach (**Edytuj pulpit**, koło zębate).
- Styl „Szkło” zawsze zostaje z przodu.

### Słabszy komputer

W ustawieniach, w sekcji **System**, jest wiersz **Wydajność**. **Auto** sam włącza tryb lekki na słabszym sprzęcie. **Lekka** daje mniej cieni i animacji i zużywa mniej pamięci, ale panel boczny otwiera się za pierwszym razem trochę wolniej.

### Skróty

W panelu bocznym, przy nagłówku **Skróty**, kliknij **+ dodaj**. Wpisz nazwę, a pod nią kroki, każdy w osobnej linii, na przykład:

```text
app Spotify
url https://example.com
```

Sam adres strony bez słowa `url` też zadziała.

### Pogoda i miejsce

W ustawieniach, w sekcji **Układ i język**, wpisz swoje miasto. Puste pole oznacza miejsce wykryte w przybliżeniu na podstawie adresu internetowego.

### Własny zestaw i cofanie zmian

Obecny wygląd zapiszesz jako własny preset pod listą układów. Kopie ustawień powstają same, także przed każdą zmianą presetu. Wrócisz do nich w sekcji **Kopie ustawień**, przyciskiem **Przywróć**.

## 5. Start razem z komputerem

W ustawieniach, w sekcji **System**, włącz **Uruchamiaj z Windows** (na innych systemach nazwa jest podobna). Na Windows zaraz po zalogowaniu pojawia się Twoja tapeta, a widgety dochodzą, gdy SynDesk jest gotowy. Klawisz Shift trzymany podczas logowania pomija SynDeska ten jeden raz.

Jeśli chcesz, żeby pulpit Windows nie pokazał się nawet na chwilę, jest wersja próbna **SynDesk zamiast Eksploratora** w tej samej sekcji. Przeczytaj najpierw opis przy przycisku. Zwykły pulpit wraca po **Ctrl+Alt+Shift+E**.

## 6. Wyłączenie i powrót do zwykłego pulpitu

Otwórz ustawienia i na samym dole, w wierszu **Wyłącz SynDesk**, kliknij **Wyłącz**, a potem potwierdź. Możesz też otworzyć panel boczny, wpisać `zakończ syndesk` i nacisnąć Enter dwa razy. Ta sama opcja jest w menu ikony SynDeska przy zegarze. Komputer działa dalej, a na Windows wracają pasek zadań i ikony.

Jeśli na Windows pasek zadań nie wróci, uruchom `Przywroc Windows.bat` z folderu programu. Po instalacji leży on w `%LOCALAPPDATA%\Programs\SynDesk\resources\app`. Tę ścieżkę możesz wkleić w pasek adresu Eksploratora plików.

## 7. Odinstalowanie

Najpierw wyłącz autostart w ustawieniach (sekcja **System**) i wyłącz SynDeska.

- **Windows:** Ustawienia > Aplikacje > Zainstalowane aplikacje > SynDesk > Odinstaluj. Odinstalowanie oddaje pasek zadań i ikony.
- **Linux:** usuń plik AppImage.
- **macOS:** przenieś SynDesk z folderu Aplikacje do Kosza.

Ustawienia zostają na dysku, żeby można było do nich wrócić. Jeśli ich nie potrzebujesz, usuń folder:

| System | Folder ustawień |
|---|---|
| Windows | `%APPDATA%\SynDesk` |
| Linux | `~/.config/SynDesk` |
| macOS | `~/Library/Application Support/SynDesk` |

Tapety leżą osobno, w folderze `SynDesk` wewnątrz Twojego folderu z obrazami. Zanim go usuniesz, sprawdź, czy nie ma tam Twoich zdjęć.

Jeśli zmieniałeś lub zmieniałaś kursor w SynDesku, przed odinstalowaniem wybierz w sekcji **Kursor myszy** pozycję **Windows**. Tło ekranu blokady zmienisz z powrotem w ustawieniach Windows.

## 8. Najczęstsze kłopoty

| Problem | Co zrobić |
|---|---|
| Panel nie wysuwa się z krawędzi | Sprawdź, czy jest włączone otwieranie po najechaniu (Ctrl+Shift+F5 przełącza). W grze i filmie na pełnym ekranie panel celowo się nie otwiera. |
| Skrót nie działa | Zajął go inny program. W ustawieniach przy skrócie będzie o tym informacja. Ustaw inny. |
| Napisy słabo widać | Ustaw **Kolor napisów na pulpicie** na Jasne albo Ciemne, albo zwiększ przyciemnienie tapety. |
| Nie ma odtwarzacza na pulpicie | Widget muzyki pokazuje się dopiero, gdy coś gra. |
| Brak pogody lub kursów | Potrzebują internetu. Sprawdź też nazwę miasta. |
| Zegar nie chowa się za obrazem | Kliknij **Ustaw zegar** w ustawieniach, w sekcji **System**. Jeśli zobaczysz „Brak dobrego miejsca”, ta tapeta albo ten styl zegara się nie nadaje. Najlepiej działa „Wielki”. |
| Komputer jest wolny | Ustaw **Wydajność** na **Lekka**. |
| Chcę oszczędzać baterię | Otwórz górny pasek, kliknij baterię i włącz **Oszczędzanie energii**. Wyłączenie oddaje poprzednie ustawienie systemu. Na Windows, gdy ładowarka jest podłączona, tryb może ruszyć dopiero po jej odłączeniu. Gdy przełącznika nie ma, komputer nie ma baterii albo system tego nie udostępnia. |
| Komputer zwalnia | Kliknij na pulpicie widget z CPU i RAM. Zobaczysz, które programy ile zużywają. Kliknij program, żeby go zamknąć albo wymusić zakończenie. Programów systemu SynDesk nie zamyka. |
| Chcę inne foldery w Szybkim dostępie | Ustawienia, sekcja **Skróty i ikony**. Gotowe miejsca da się schować, własne foldery dodać. To samo jest w kreatorze pierwszego uruchomienia. |
| Program ma literę zamiast ikony | W pliku `%APPDATA%\SynDesk\okna.log` linia `ikona domyslna` mówi, dlaczego. Własną ikonę ustawisz prawym przyciskiem myszy. |
| Windows pyta „Wybierz aplikację” | Otwarto plik albo adres, do którego nie ma programu. W pliku `%APPDATA%\SynDesk\okna.log` jest linia `okno "Wybierz aplikacje"` z informacją, co je wywołało. |
| Funkcja jest wyszarzona | Ten system jej nie ma. Powód jest napisany obok. |

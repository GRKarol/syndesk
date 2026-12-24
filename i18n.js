/* tlumaczenie interfejsu: polskie napisy zostaja w kodzie, przy jezyku English podmieniam tekst w locie */
(function () {
  const D = {
    'Automatyczna': 'Automatic', 'Przed przywróceniem': 'Before restore', 'Przed zmianą presetu': 'Before preset change', 'Przed apply.json': 'Before apply.json', 'Kopia': 'Backup',
    'Sprawdzaj nowe wersje': 'Check for new versions', 'Przy starcie i raz na dobę pyta GitHuba o ostatnie wydanie. Nic o Tobie nie wysyła i sam niczego nie pobiera.': 'Asks GitHub for the latest release on start and once a day. Sends nothing about you and never downloads anything by itself.', 'Otwórz stronę wydania': 'Open the release page',
    'Programy bez ikon': 'Apps without icons', 'Zapisuje plik z listą i powodami. Plik można wysłać autorowi, nazwa użytkownika jest w nim zakryta.': 'Saves a file with the list and the reasons. You can send it to the author; your user name is masked in it.', 'Zapisz listę': 'Save the list',
    // wyglady
    'Na pulpicie nie ma teraz zegara': 'There is no clock on the desktop', 'Dodaj go i wybierz styl poniżej': 'Add one and pick a style below', 'Dodaj zegar': 'Add a clock', 'Który zegar zmieniasz': 'Which clock to change',
    'Wielki': 'Giant', 'Słowo': 'Word', 'Szeroki': 'Wide', 'Kremowy': 'Cream', 'Wyrównanie': 'Alignment', 'Do lewej': 'Left', 'Do środka': 'Centre', 'Do prawej': 'Right', 'Za pierwszym planem tapety': 'Behind the wallpaper foreground', 'Wyglądy i układy': 'Looks and layouts', 'Gotowe wyglądy': 'Ready-made looks', 'Tapeta, kolory, czcionki i układ naraz. Przed zmianą powstaje kopia ustawień.': 'Wallpaper, colours, fonts and layout at once. Your settings are backed up first.', 'Układy i Twoje presety': 'Layouts and your presets', 'Układ widgetów bez zmiany tapety.': 'Widget layout without changing the wallpaper.', 'Czcionka SynDeska': 'SynDesk font', 'Panele, paski i widgety. Czcionkę zegara wybierasz osobno, w jego opcjach na pulpicie.': 'Panels, bars and widgets. The clock font is set separately, in the clock options on the desktop.', 'Systemowa': 'System', 'Nie udało się': 'Failed',
    // panel boczny
    'Esc zamyka · ↑↓ Enter': 'Esc closes · ↑↓ Enter', 'Nic nie znaleziono': 'Nothing found', 'Skróty': 'Shortcuts', '+ dodaj': '+ add', 'edytuj': 'edit', 'gotowe': 'done',
    'Brak skrótów. Dodaj stronę, folder albo całą sekwencję jednym kliknięciem.': 'No shortcuts yet. Add a page, a folder or a whole sequence that runs in one click.',
    'Otwarte okna': 'Open windows', 'Ostatnio używane': 'Recently used', 'Szybki dostęp': 'Quick access', 'Rynki': 'Markets', 'Telefon': 'Phone',
    'Ten komputer': 'This PC', 'Pobrane': 'Downloads', 'Dokumenty': 'Documents', 'Obrazy': 'Pictures', 'Pulpit': 'Desktop', 'Kosz': 'Recycle Bin',
    'Wiadomości': 'Messages', 'Napisz': 'New text', 'Ekran': 'Screen', 'Wyślij plik': 'Send file', 'Zdjęcia': 'Photos', 'Połączenia': 'Calls', 'Otwórz': 'Open',
    'Łącze z telefonem': 'Phone Link', 'Łącze z telefonem działa w tle': 'Phone Link is running in the background', 'Łącze z telefonem wyłączone': 'Phone Link is off',
    'Wybierz plik. Otworzę okno Udostępnij, wybierz w nim Łącze z telefonem.': 'Pick a file. The Share window opens next; choose Phone Link there.',
    'Zapisz': 'Save', 'Anuluj': 'Cancel', 'Nazwa (np. Poranny run)': 'Name (e.g. Morning run)',
    'program': 'app', 'plik': 'file', 'okno': 'window', 'komenda': 'command', 'wynik': 'result', 'sieć': 'web',
    'Programy, pliki, okna, komendy, działania…': 'Apps, files, windows, commands, actions…',
    'Ustawienia SynDesk': 'SynDesk settings', 'Zablokuj': 'Lock', 'Uśpij': 'Sleep', 'Zamknij panel': 'Close panel', 'Zamknij okno': 'Close window',
    'Wyłącz komputer': 'Shut down the computer', 'Zmień ikonę': 'Change icon', 'anuluj': 'cancel', 'zapisz': 'save', 'Bateria i jasność': 'Battery and brightness',
    'Jedna linia = jeden krok: url, open (plik/folder), app (program), cmd (polecenie w tle), wait (sekundy). Link wklejony bez słowa też zadziała.': 'One line = one step: url, open (file/folder), app (program), cmd (background command), wait (seconds). A bare link works too.',
    'Otwórz Spotify': 'Open Spotify', 'Nic nie gra.': 'Nothing is playing.',
    // gorny pasek
    'Ładuję…': 'Loading…', 'Powiadomienia': 'Notifications', 'Działa w tle': 'Running in background', 'Brak powiadomień': 'No notifications', 'Brak danych (offline?)': 'No data (offline?)',
    'Brak rozpoznanych programów': 'No recognised apps', 'teraz': 'now', 'Więcej: powiadomienia, rynki, ikony w tle': 'More: notifications, markets, background apps',
    'Powiadomienia Windows': 'Windows notifications', 'Zasilanie i szybkie ustawienia': 'Power and quick settings', 'Sieci Wi-Fi': 'Wi-Fi networks', 'Dźwięk': 'Sound', 'Zasilanie': 'Power',
    // pulpit
    'Dodaj': 'Add', 'Gotowe': 'Done', 'Zegar': 'Clock', 'Pogoda': 'Weather', 'Fala muzyki': 'Music wave', 'Muzyka': 'Music', 'Pasek programów': 'App strip', 'Obciążenie': 'System load',
    'Wykres giełdy': 'Market chart', 'Dodaj skrót': 'Add shortcut', 'Ostatnie': 'Recent', 'Kalendarz': 'Calendar', 'Czas na świecie': 'World clock', 'Notatka': 'Note', 'Karuzela': 'Carousel', 'Pasek': 'Row', 'Siatka': 'Grid', 'Miasto': 'City', 'Dysk': 'Disk', 'Nowy Jork': 'New York', 'Londyn': 'London', 'Warszawa': 'Warsaw', 'Dubaj': 'Dubai', 'Tokio': 'Tokyo',
    'SynDesk zamiast Eksploratora (wersja próbna)': 'SynDesk instead of Explorer (experimental)', 'Tylko dla tego konta, od następnego logowania. Zamiast pulpitu Windows od razu widać SynDeska. Gdy SynDesk nie wstanie, zwykły pulpit wraca sam. Powrót w każdej chwili: Ctrl+Alt+Shift+E.': 'This account only, from the next sign-in. SynDesk appears right away instead of the Windows desktop. If SynDesk does not start, the normal desktop comes back by itself. Way back at any time: Ctrl+Alt+Shift+E.',
    'Eksplorator w tle': 'Explorer in the background', 'Tak: Eksplorator wstaje niewidoczny pod SynDeskiem, więc powiadomienia, ikony przy zegarze i menu Start dalej działają. Nie: Eksplorator nie startuje wcale, jest lżej, ale te rzeczy znikają.': 'Yes: Explorer starts unseen under SynDesk, so notifications, tray icons and the Start menu keep working. No: Explorer does not start at all, which is lighter, but those things are gone.',
    'Zegar za pierwszym planem tapety': 'Clock behind the wallpaper foreground', 'Ustaw zegar': 'Place the clock', 'Program sam znajduje na tapecie górę, drzewo, budynek albo osobę i chowa za nimi kawałek zegara. Liczy to raz na tapetę, na tym komputerze, bez internetu. Gdy nie ma wyraźnego pierwszego planu albo godzina byłaby nieczytelna, zegar zostaje z przodu.': 'SynDesk finds the mountain, tree, building or person in the wallpaper and hides a part of the clock behind it. It does this once per wallpaper, on this computer, offline. If there is no clear foreground, or the time would be hard to read, the clock stays in front.',
    'Wydajność': 'Performance', 'Auto: na słabszym komputerze włącza się tryb lekki. Lekki: mniej cieni i animacji, rzadsze odświeżanie, panel zwalnia pamięć, gdy go nie używasz.': 'Auto: a weaker computer gets the light mode. Light: fewer shadows and animations, less frequent refresh, the panel frees its memory when you are not using it.', 'Pełna': 'Full', 'Lekka': 'Light',
    'Włącz': 'Turn on', 'Zegar 12-godzinny': '12-hour clock', 'Temperatura w °F': 'Temperature in °F', 'Tydzień zaczyna się w niedzielę': 'Week starts on Sunday', 'Notatka na pulpicie': 'Desktop note', 'Pokazuje ją widget „Notatka”. Dodasz go w edycji pulpitu.': 'Shown by the Note widget. Add it in desktop editing.', 'Ostatnie · pusto': 'Recent · empty', 'Skróty · pusto': 'Shortcuts · empty', 'Styl': 'Style', 'Skos': 'Slanted', 'Cienki': 'Thin', 'Stos': 'Stacked', 'Konsola': 'Console', 'Szkło': 'Glass',
    'Czcionka': 'Font', 'Kolor': 'Colour', 'Biały': 'White', 'Akcent': 'Accent', 'Data': 'Date', 'Sekundy': 'Seconds', 'Tak': 'Yes', 'Nie': 'No', 'Dzień tygodnia': 'Weekday', 'Instrument': 'Instrument', 'Złoto': 'Gold',
    'Ten widget nie ma opcji. Przeciągnij go, zmień rozmiar plusem i minusem albo usuń krzyżykiem.': 'This widget has no options. Drag it, resize it with plus and minus, or remove it with the cross.',
    'Otwórz Claude': 'Open Claude', 'Uruchom Claude': 'Open Claude', 'Claude pracuje': 'Claude is working', 'Claude czeka': 'Claude is waiting',
    'Przełącz': 'Switch to', 'Pokaż w folderze': 'Show in folder',
    // ustawienia
    'Presety': 'Presets', 'Zapisz obecny wygląd jako swój preset': 'Save the current look as your preset', 'Zapamiętuje układ, szkło, kolory, animacje i tapetę. Ta sama nazwa nadpisuje poprzedni zapis.': 'Keeps the layout, glass, colours, animations and wallpaper. The same name overwrites the earlier one.', 'Nazwa presetu': 'Preset name', 'Zapisz preset': 'Save preset',
    'Skróty i ikony': 'Shortcuts and icons', 'Miejsca w panelu bocznym. Gotowe możesz schować, własne foldery dodać i usunąć': 'Places in the side panel. Hide the built-in ones, add and remove your own folders', 'Dodaj folder…': 'Add a folder…',
    'Skróty klawiszowe': 'Keyboard shortcuts', 'Ściągawka na ekranie': 'On-screen cheat sheet', 'Pokazuje wszystkie skróty na środku ekranu': 'Shows every shortcut in the middle of the screen', 'Przywróć domyślne': 'Restore defaults', 'Pokaż': 'Show',
    'Z tapety: paleta liczona z obrazu, obejmuje pulpit, panele i to okno. Własny: jeden kolor wszędzie.': 'From wallpaper: a palette taken from the image, used on the desktop, the panels and this window. Custom: one colour everywhere.',
    'Wyłącz, jeśli ma się otwierać tylko skrótem klawiszowym': 'Turn off to open it only with the keyboard shortcut', 'Płynne odblokowanie': 'Smooth unlock',
    'Po odblokowaniu i po starcie Windows tapeta zostaje na ekranie, aż pulpit będzie gotowy: najwyżej 6 s, po starcie systemu 20 s. Klik pomija czekanie.': 'After unlocking and after Windows starts, the wallpaper stays until the desktop is ready: 6 s at most, 20 s after a system start. A click skips the wait.',
    'Kreator pierwszego uruchomienia': 'First-run setup', 'Otwórz kreator': 'Open setup', 'Wyłącz SynDesk': 'Turn SynDesk off', 'Wyłącz': 'Turn off', 'Wraca zwykły pulpit i pasek Windows. Komputer działa dalej.': 'The normal desktop and taskbar come back. The computer stays on.',
    'Ikona w zasobniku (jeśli pasek zadań jest widoczny): klik = panel boczny, dwuklik = ustawienia.': 'Tray icon (when the taskbar is visible): click = side panel, double-click = settings.',
    'Pulpit włączony': 'Desktop on', 'Dzień, zegar, pogoda, wizualizer': 'Day, clock, weather, visualiser', 'Tylko dzień i zegar': 'Just the day and clock',
    'Panel systemowy jak neofetch': 'System panel like neofetch', 'Czysty': 'Clean', 'Sama tapeta': 'Wallpaper only', 'Tapeta': 'Wallpaper', 'Dodaj obrazy…': 'Add images…', 'Następna': 'Next',
    'Otwórz folder': 'Open folder', 'Przyciemnienie': 'Dimming', 'Żeby tekst był czytelny': 'Keeps text readable', 'Rozmycie tapety': 'Wallpaper blur', 'Pulpit i widgety': 'Desktop and widgets',
    'Edytuj pulpit': 'Edit desktop', 'Edytuj': 'Edit', 'Przywróć układ presetu': 'Restore the preset layout', 'Wczytuje ponownie układ wybranego typu powyżej': 'Reloads the layout of the type chosen above', 'Przywróć': 'Restore',
    'Przeciągaj widgety, zmieniaj rozmiar, dodawaj i usuwaj: zegar, pogoda, obciążenie CPU/GPU/RAM, wykres giełdy, muzyka, skróty. Prawy przycisk myszy na pustym pulpicie też włącza edycję.': 'Drag widgets, resize, add and remove: clock, weather, CPU/GPU/RAM load, market chart, music, shortcuts. Right-clicking an empty spot on the desktop also starts editing.',
    'Szkło i motyw': 'Glass and theme', 'Przezroczystość szkła': 'Glass opacity', 'Mniej = bardziej przezroczyste': 'Lower = more transparent', 'Rozmycie tła pod szkłem': 'Blur under glass',
    'Mniej = mniej matowe': 'Lower = less frosted', 'Połysk i odbicia': 'Sheen and reflections', 'Soczewka na krawędziach': 'Edge lens', 'Nasycenie kolorów szkła': 'Glass colour saturation', 'Kolor motywu': 'Theme colour',
    'Z tapety: główny kolor i dwa najbliższe odcienie. Własny: jeden kolor wszędzie.': 'From wallpaper: the main colour and its two nearest shades. Custom: one colour everywhere.', 'Z tapety': 'From wallpaper', 'Własny': 'Custom',
    'Kolor napisów na pulpicie': 'Desktop text colour', 'Auto: ciemne na jasnej tapecie, jasne na ciemnej': 'Auto: dark on a light wallpaper, light on a dark one', 'Jasne': 'Light', 'Ciemne': 'Dark',
    'Kolor z okładki utworu': 'Colour from album cover', 'Dopasowany: kolor okładki przygaszony do jasności tapety, bez jaskrawych barw. Pełny: kolor jak na okładce.': 'Matched: the cover colour toned to the wallpaper brightness, never garish. Full: the colour as on the cover.',
    'Dopasowany': 'Matched', 'Pełny': 'Full', 'Kolor motywu ': 'Theme colour', 'Szkło dopasowane do aplikacji pod spodem': 'Glass matches the app underneath',
    'Panel i górny pasek otwarte nad programem biorą jego obraz i kolory, a nie tapety': 'The panel and top bar opened over an app take its image and colours instead of the wallpaper',
    'Szybkość pozostałych animacji': 'Speed of other animations', 'Elementy w panelach, przyciski. Wyżej = szybciej': 'Items in panels, buttons. Higher = faster',
    'Pasek boczny': 'Side panel', 'Górny pasek': 'Top bar', 'Otwieranie po najechaniu': 'Open on hover', 'Zamykanie po odjechaniu': 'Close when the mouse leaves', 'Animacja': 'Animation', 'Długość animacji': 'Animation length',
    'Ile myszka musi stać przy lewej krawędzi:': 'How long the mouse rests at the left edge:', 'Ile myszka musi stać przy górnej krawędzi:': 'How long the mouse rests at the top edge:',
    'Po jakim czasie od zjechania myszką z panelu się zamyka:': 'How long after the mouse leaves the panel it closes:',
    'Wysuw': 'Slide', 'Sprężyna': 'Spring', 'Przenikanie': 'Fade', 'Powiększenie': 'Zoom', 'Rozmycie': 'Blur', 'od razu': 'instant', 'wyłączone': 'off',
    'Wyspa u góry ekranu': 'Island at the top of the screen', 'Mała pigułka, która rozwija się, gdy coś przyjdzie. Nie pokazuje się nad grami i pełnym ekranem. Ostrzeżenia o baterii działają także po wyłączeniu wyspy.': 'A small pill that expands when something comes in. It stays away from games and full screen. Battery warnings work even with the island off.',
    'Ostrzeżenia o baterii': 'Battery warnings', 'Raz na każdy próg, widoczne nad programami do kliknięcia OK albo podłączenia ładowarki': 'Once per level, stays above apps until you click OK or plug in the charger', 'Sprawdź, jak wygląda ostrzeżenie o baterii': 'See what the battery warning looks like', 'Bateria 5%': 'Battery 5%', 'Progi baterii w procentach': 'Battery levels in percent', 'Po przecinku, najwyżej 6 progów': 'Separated by commas, up to 6 levels',
    'Powiadomienia z innych programów': 'Notifications from other apps', 'Czytane z tego komputera i nigdzie nie wysyłane': 'Read on this computer and never sent anywhere', 'Ukryj treść wiadomości': 'Hide message content', 'Widać tylko nazwę programu, bez tytułu i tekstu': 'Shows only the app name, without title and text',
    'Jak długo widać kartę': 'How long a card stays', 'Nowe programy': 'New apps', 'Co robić z programem, którego nie ma jeszcze na liście poniżej': 'What to do with an app that is not on the list below yet', 'Pokazuj': 'Show', 'Wyciszaj': 'Mute',
    'Które programy pokazywać': 'Which apps to show', 'Podświetlone wyskakują na wyspie. Wyciszone zostają tylko na liście w górnym pasku.': 'Highlighted ones appear on the island. Muted ones stay only in the top bar list.', 'Sprawdź, jak to wygląda': 'See what it looks like', 'Bateria 15%': 'Battery 15%', 'Powiadomienie': 'Notification',
    'Pasek programów na pulpicie': 'App strip on the desktop', 'Czułość gładzika': 'Touchpad sensitivity', 'bardzo czuły': 'very sensitive', 'średni': 'medium', 'mało czuły': 'low',
    'Ile trzeba przesunąć palcami, żeby przejść o jedną aplikację. Kółko myszy działa bez zmian:': 'How far your fingers move to step one app. The mouse wheel stays as it is:',
    'Kopie ustawień': 'Settings backups', 'Zapisz kopię teraz': 'Save a backup now', 'Nazwa kopii': 'Backup name', 'Zapisz': 'Save',
    'Zapamiętuje pulpit, widgety, szkło, motyw i resztę ustawień. Program robi też własne kopie sam, przed zmianami i przy starcie (ostatnie 40).': 'Remembers the desktop, widgets, glass, theme and all other settings. SynDesk also makes its own copies before changes and at start (the last 40).',
    'Układ i język': 'Layout and language', 'Położenie': 'Position', 'Lewo': 'Left', 'Środek': 'Centre', 'Prawo': 'Right', 'Język': 'Language', 'Miasto do pogody': 'Weather city',
    'Puste = wykryj automatycznie': 'Empty = detect automatically', 'np. Kraków': 'e.g. London', 'System': 'System', 'Ukryj pasek zadań Windows': 'Hide the Windows taskbar',
    'Znika całkiem. Zastępuje go pasek boczny po lewej. Wraca po wyłączeniu SynDesk': 'Gone completely, replaced by the side panel on the left. Comes back when SynDesk is off',
    'Pasek boczny wysuwa się po najechaniu na lewą krawędź': 'Side panel opens when the mouse touches the left edge', 'Wczytuje ponownie układ presetu wybranego powyżej': 'Reloads the layout of the preset chosen above',
    'Ukryj ikony pulpitu': 'Hide desktop icons', 'Wracają po wyłączeniu SynDesk lub zamknięciu': 'They come back when SynDesk is off or closed', 'Indeks plików': 'File index', 'Odśwież': 'Refresh',
    'Ekran blokady w stylu szkła': 'Glass-style lock screen', 'Zmienia tylko tło ekranu blokady. Zegar i logowanie zostają systemowe. Aktualizuje się przy zmianie tapety.': 'Changes only the lock screen background. The clock and sign-in stay as in Windows. Updates when the wallpaper changes.',
    'Ustaw ekran blokady teraz': 'Set the lock screen now', 'Ustaw': 'Set', 'Błąd': 'Error', 'Uruchamiaj z Windows': 'Start with Windows', 'Zamknij SynDesk': 'Quit SynDesk', 'Zamknij': 'Quit',
    'panel boczny': 'side panel', 'górny pasek': 'top bar', 'konsola': 'console', 'ustawienia': 'settings', 'włącz / wyłącz SynDesk': 'SynDesk on / off', 'następna tapeta': 'next wallpaper', 'krawędzie wł./wył.': 'edges on/off',
    'W wyszukiwarce:': 'In search:', 'otwórz,': 'open,', 'pokaż w folderze,': 'show in folder,', 'kopiuj ścieżkę.': 'copy path.',
    'Wyczyść wszystko': 'Clear all', 'Zmień': 'Change', 'Usuń': 'Remove', 'Tło': 'Background', 'Bez tła': 'None', 'Ciemne': 'Dark', 'Kolor akcentu': 'Accent colour', 'Motyw': 'Theme',
    'Mięta': 'Mint', 'Bursztyn': 'Amber', 'Róż': 'Rose', 'Niebo': 'Sky', 'Fiolet': 'Violet', 'Wysokość': 'Height', 'Średnia': 'Medium', 'Niska': 'Low', 'Wysoka': 'Tall',
    'Przyciąganie: wł.': 'Snapping: on', 'Przyciąganie: wył.': 'Snapping: off', 'Dopasuj do tapety': 'Fit to wallpaper', 'Dopasuj układ do tapety': 'Fit layout to wallpaper', 'Dopasuj': 'Fit',
    'Program sam rozkłada widgety w spokojnych, ciemnych miejscach tapety, z dala od twarzy i detali. Działa też z menu pod prawym przyciskiem na pulpicie.': 'Places widgets on calm, dark parts of the wallpaper, away from faces and detail. Also in the desktop right-click menu.',
    'Położenie widgetów': 'Widget position', 'Przesuwa cały układ do lewej albo prawej krawędzi. Środek = tak, jak je ułożyłeś': 'Shifts the whole layout to the left or right edge. Centre = as you arranged it',
    'Rynki': 'Markets', 'Co obserwujesz': 'What you watch', 'Pokazuje się w górnym pasku i panelu bocznym. Widget wykresu wybierasz w jego opcjach': 'Shown in the top bar and side panel. The chart widget is set in its own options',
    'Dodaj własny symbol': 'Add your own symbol', 'Symbol z Yahoo Finance, np. CDR.WA, PKN.WA, AMZN, GBPPLN=X': 'A Yahoo Finance symbol, e.g. CDR.WA, PKN.WA, AMZN, GBPPLN=X', 'np. CDR.WA': 'e.g. CDR.WA',
    'Kursor myszy': 'Mouse pointer', 'Wygląd kursora': 'Pointer style', 'Zmienia się od razu w całym systemie. Windows przywraca zwykły kursor': 'Changes right away across the system. Windows restores the normal pointer',
    'Tapeta ekranu blokady': 'Lock screen wallpaper', 'Ta sama co pulpit': 'Same as desktop', 'Wybierz': 'Choose', 'Jak pulpit': 'Same as desktop', 'Srebro': 'Silver', 'Ropa': 'Oil',
    'Zakończ edycję': 'Finish editing', 'Kliknij, żeby połączyć': 'Click to connect', 'Sprawdzam…': 'Checking…',
    // konsola
    'Zamknij (Esc)': 'Close (Esc)', 'wpisz polecenie, Esc zamyka, Ctrl+L czyści': 'type a command, Esc closes, Ctrl+L clears', 'Folder domowy': 'Home folder'
  };
  const R = [
    [/^([\d\s  ]+) plików$/, '$1 files'], [/^indeksuję…\s*(.*)$/, 'indexing… $1'], [/^zaindeksowano (.*) plików$/, '$1 files indexed'],
    [/^(.*) · (\d+) nieprzeczytane$/, '$1 · $2 unread'], [/ · Połączono/, ' · Connected'], [/^Połączono( · (\d+) nieprzeczytane)?$/, 'Connected$1'], [/^(.*) · (\d+) min$/, '$1 · $2 min'], [/^(.*) · teraz$/, '$1 · now'], [/ · Nawiązywanie połączenia/, ' · Connecting'],
    [/^(\d+) min$/, '$1 min'], [/^(\d+) godz\.$/, '$1 h'], [/^(\d+) dn\.$/, '$1 d'], [/^(.*) · Enter jeszcze raz$/, '$1 · Enter again'], [/^(.*) · pusto$/, '$1 · empty'], [/^\+ (.+)$/, null]
  ];
  let lang = 'pl', busy = false;
  function tr(src) {
    const k = src.trim(); if (!k) return null;
    if (D[k]) return src.replace(k, D[k]);
    for (const [re, rp] of R) if (re.test(k)) { if (rp === null) { const m = k.match(re), t = D[m[1]]; return t ? src.replace(k, '+ ' + t) : null; } return src.replace(k, k.replace(re, rp)); }
    return null;
  }
  // poza Windows: te same okna, bez slowa "Windows" tam, gdzie chodzi o system w ogole
  const NW = window.api && api.plat && api.plat.id !== 'win32' ? [['Uruchamiaj z Windows', 'Uruchamiaj razem z systemem'], ['Start with Windows', 'Start with the system'], ['pulpit i pasek Windows.', 'pulpit.'], ['desktop and taskbar come back', 'desktop comes back'], ['Ustawienia Windows', 'Ustawienia systemu'], ['Windows settings', 'System settings'], ['Personalizacja Windows', 'Wygląd systemu'], ['Windows personalisation', 'System appearance']] : [];
  const sysTxt = s => { for (const [a, b] of NW) if (s.includes(a)) return s.replace(a, b); return s; };
  function doText(n) {
    if (!NW.length) return doText0(n);
    if (n._nw !== undefined && n.nodeValue === n._nw) { if (n._nwL === lang) return; n.nodeValue = n._nw0; }   // zmiana jezyka: tlumaczymy od oryginalu
    n._nw = undefined; doText0(n); const w = sysTxt(n.nodeValue); if (w !== n.nodeValue) { n._nw0 = n.nodeValue; n._nw = w; n._nwL = lang; n.nodeValue = w; }
  }
  function doText0(n) {
    if (n._tr !== undefined && n.nodeValue !== n._tr) { n._src = undefined; n._tr = undefined; }
    if (lang === 'en') { const src = n._src !== undefined ? n._src : n.nodeValue, t = tr(src); if (t !== null && n.nodeValue !== t) { n._src = src; n._tr = t; n.nodeValue = t; } }
    else if (n._src !== undefined) { const s = n._src; n._src = undefined; n._tr = undefined; n.nodeValue = s; }
  }
  function doAttr(el) {
    for (const a of ['title', 'placeholder']) {
      if (!el.hasAttribute(a)) continue; const k = '_' + a, v = el.getAttribute(a);
      if (el[k + 't'] !== undefined && v !== el[k + 't']) { el[k] = undefined; el[k + 't'] = undefined; }
      if (lang === 'en') { const src = el[k] !== undefined ? el[k] : v, t = tr(src); if (t !== null && v !== t) { el[k] = src; el[k + 't'] = t; el.setAttribute(a, t); } }
      else if (el[k] !== undefined) { const s = el[k]; el[k] = undefined; el[k + 't'] = undefined; el.setAttribute(a, s); }
    }
  }
  function walk(root) {
    if (!root) return; busy = true;
    if (root.nodeType === 3) doText(root);
    else { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const p = n.parentNode; if (p && /^(SCRIPT|STYLE)$/.test(p.nodeName)) continue; doText(n); }
      if (root.nodeType === 1) { doAttr(root); root.querySelectorAll('[title],[placeholder]').forEach(doAttr); } }
    busy = false;
  }
  const mo = new MutationObserver(ms => { if (busy) return; for (const m of ms) { if (m.type === 'characterData') walk(m.target); else m.addedNodes.forEach(walk); if (m.type === 'attributes') doAttr(m.target); } });
  function setLang(l) { if (!l || l === lang) return; lang = l; document.documentElement.lang = l; walk(document.body); }
  function start() { if (NW.length) walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder'] }); api.getCfg().then(c => setLang(c && c.lang)); api.onCfg(c => setLang(c && c.lang)); }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
  window.T = (pl, en) => lang === 'en' ? en : pl;
})();

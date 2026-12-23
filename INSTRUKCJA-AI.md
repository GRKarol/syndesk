# SynDesk z pomocą AI

Asystent AI może ułożyć pulpit za Ciebie: dobrać wygląd, widgety, skróty i kolory. Wersja bez AI jest w pliku `INSTRUKCJA.md`.

Asystent niczego nie przestawia w systemie. Zapisuje jeden plik, `apply.json`, a SynDesk sprawdza każde pole, robi kopię ustawień i dopiero wtedy wprowadza zmiany. Każdą można cofnąć.

## Zanim zaczniesz

1. Zainstaluj i uruchom SynDeska według punktów 1 i 2 z `INSTRUKCJA.md`. Kreator możesz zamknąć przyciskiem **Pomiń**. Na Windows sprawdź przedtem na jego drugiej stronie, czy pasek zadań ma być schowany.
2. Zostaw SynDeska włączonego. Plik `apply.json` działa tylko wtedy, gdy program jest uruchomiony.
3. Znajdź plik `SKILL.md`. To opis dla asystenta. Leży w folderze programu, w `skill/syndesk-pulpit`:

| Instalacja | Pełna ścieżka |
|---|---|
| Windows | `%LOCALAPPDATA%\Programs\SynDesk\resources\app\skill\syndesk-pulpit\SKILL.md` |
| macOS | `/Applications/SynDesk.app/Contents/Resources/app/skill/syndesk-pulpit/SKILL.md` |
| Folder ze źródłami | `skill/syndesk-pulpit/SKILL.md` |
| Linux, AppImage | plik jest w środku paczki. Wyjmiesz go poleceniem `./SynDesk-1.6.0-x86_64.AppImage --appimage-extract`, a potem znajdziesz w `squashfs-root/resources/app/skill/syndesk-pulpit/SKILL.md` |

## Sposób A: asystent, który ma dostęp do plików

Nadaje się na przykład Claude Code albo inny asystent, który umie czytać i zapisywać pliki na Twoim komputerze.

1. Otwórz asystenta.
2. Wklej poniższy tekst. W pierwszej linii wpisz ścieżkę do `SKILL.md` z tabeli wyżej.

```text
Instrukcja SynDeska: [WKLEJ ŚCIEŻKĘ DO SKILL.md]

Ułóż mi pulpit w programie SynDesk. Najpierw przeczytaj instrukcję z pierwszej linii i trzymaj się jej.
1. Zapisz {} jako apply.json w folderze danych SynDeska, odczekaj 3 sekundy i przeczytaj apply-result.json.
   Zobaczysz rozdzielczość ekranu, programy, tapety i obecny układ. Jeśli plik nie powstanie w 10 sekund,
   napisz mi, że SynDesk nie jest uruchomiony, i zatrzymaj się.
2. Zadaj mi najwyżej trzy pytania: do czego używam komputera, co chcę widzieć od razu, czy ma być spokojnie, czy kolorowo.
3. Zaproponuj jeden gotowy wygląd z instrukcji i ewentualne zmiany w widgetach oraz skrótach. Poczekaj na moją zgodę.
4. Zapisz całość do apply.json, przeczytaj apply-result.json i popraw to, co jest w polu "problems".
5. Napisz krótko, co się zmieniło i jak to cofnąć.
Zapisuj wyłącznie apply.json (i pomocniczy apply.tmp). Niczego nie instaluj, nie usuwaj i nie zmieniaj innych plików.
```

3. Odpowiedz na pytania. Zmiana będzie widoczna na pulpicie po około sekundzie od zapisania pliku.
4. Jeśli coś Ci nie pasuje, napisz to zwykłym zdaniem, na przykład: „zegar mniejszy i po prawej, bez wykresu”.

W Claude Code możesz zainstalować tę instrukcję na stałe: skopiuj folder `syndesk-pulpit` do `~/.claude/skills/` (na Windows `%USERPROFILE%\.claude\skills\`). Potem wystarczy napisać „ułóż mi pulpit w SynDesku”.

## Sposób B: zwykły czat, bez dostępu do plików

1. Otwórz `SKILL.md` w edytorze tekstu, skopiuj całość i wklej do czatu.
2. Dopisz: „Przygotuj dla mnie `apply.json`. Mam ekran 1920 na 1080, używam komputera do…, chcę widzieć…”. Podaj swoją rozdzielczość.
3. Skopiuj sam kod JSON z odpowiedzi, od pierwszej klamry `{` do ostatniej `}`.
4. Zapisz go w folderze danych jako `apply.json`:

| System | Folder danych |
|---|---|
| Windows | `%APPDATA%\SynDesk` |
| Linux | `~/.config/SynDesk` |
| macOS | `~/Library/Application Support/SynDesk` |

W Notatniku na Windows przy zapisywaniu wybierz typ **Wszystkie pliki**. Inaczej powstanie `apply.json.txt`, którego SynDesk nie zauważy.

5. Po chwili `apply.json` zniknie, a obok pojawi się `apply-result.json`. Jeśli część zmian nie weszła, wklej jego treść do czatu i poproś o poprawkę. Plik zawiera listę zainstalowanych programów, więc najpierw przeczytaj, co wysyłasz.

Najprostszy plik, na którym sprawdzisz, że wszystko działa:

```json
{ "preset": "zorza" }
```

## Cofanie

Otwórz ustawienia (Ctrl+Shift+F10), sekcja **Kopie ustawień**, wpis **Przed apply.json**, przycisk **Przywróć**.

## Czego asystent nie zmieni tym plikiem

- autostartu, chowania paska zadań i ikon Windows, trybu „SynDesk zamiast Eksploratora”,
- skrótów z poleceniami systemowymi (`cmd`); takie kroki SynDesk odrzuca,
- niczego poza ustawieniami SynDeska.

Te rzeczy włączasz tylko Ty, w ustawieniach programu.

## Instalacja z pomocą AI

Jeśli asystent ma też zainstalować program ze źródeł, wklej mu to w folderze SynDeska:

```text
Przeczytaj INSTRUKCJA.md i README.md w tym folderze. Sprawdź, czy mam Node.js 22 lub nowszy; jeśli nie, powiedz mi, skąd go pobrać,
i poczekaj. Potem uruchom "npm ci" i "npm test". Jeśli testy przejdą, uruchom "npm start". Nie włączaj autostartu
ani trybu "SynDesk zamiast Eksploratora". Nie klikaj przycisku zasilania: wyłącza cały komputer.
Na końcu napisz, co zadziałało, a co nie.
```

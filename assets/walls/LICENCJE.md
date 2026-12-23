# Tapety, maski i czcionki: źródła i licencje

Wszystkie pliki z tego folderu wolno kopiować, zmieniać i rozpowszechniać, także w ramach SynDeska. Strony źródłowe i licencje sprawdzone 23.12.2026 na Wikimedia Commons.
Zdjęcia zostały przycięte do proporcji 16:9 i przeskalowane do 3840 x 2160.

| Plik | Tytuł w Wikimedia Commons | Autor | Licencja | Źródło |
|---|---|---|---|---|
| syndesk-zorza-polarna.jpg | Lofoten, Norway (Unsplash).jpg | Johannes Groll | CC0 1.0 | https://commons.wikimedia.org/?curid=61797653 (unsplash.com/photos/upXoQv5GAr8) |
| syndesk-szczyt-i-ksiezyc.jpg | Moon over peak at Grindelwald (Unsplash).jpg | Andras Toth | CC0 1.0 | https://commons.wikimedia.org/?curid=61898591 (unsplash.com/photos/G_wyX8GOJJY) |
| syndesk-swit-nad-skalami.jpg | Sunrise at Saxon Switzerland (Unsplash).jpg | Artem Sapegin | CC0 1.0 | https://commons.wikimedia.org/?curid=61898069 (unsplash.com/photos/GP3EdRRvu2Q) |
| syndesk-wydmy-o-zmierzchu.jpg | Desert Dunes (Unsplash).jpg | Joe Mania | CC0 1.0 | https://commons.wikimedia.org/?curid=61749954 (unsplash.com/photos/tyAAl6r_c2U) |
| syndesk-zimowa-gran.jpg | Mist Over Banff Avenue (Unsplash).jpg | Tj Holowaychuk | CC0 1.0 | https://commons.wikimedia.org/?curid=61731083 (unsplash.com/photos/dMxqP4jTpo4) |
| syndesk-miasto-noca.jpg | Jackson Street Bridge and Atlanta Night Skyline (Unsplash).jpg | Joey Kyber | CC0 1.0 | https://commons.wikimedia.org/?curid=61867195 (unsplash.com/photos/Pihl8kTtX-s) |
| syndesk-zlota-mgla.jpg | Foggy mountain (Unsplash).jpg | Linh Pham | CC0 1.0 | https://commons.wikimedia.org/?curid=62092955 (unsplash.com/photos/Ud8fi9jG44g) |
| syndesk-kosmiczne-klify.jpg | NASA's Webb Reveals Cosmic Cliffs, Glittering Landscape of Star Birth.jpg | NASA, ESA, CSA, STScI | domena publiczna (materiał NASA) | https://commons.wikimedia.org/?curid=120626442 |
| syndesk-1-gory.jpg do syndesk-5-poranek.jpg | grafiki wygenerowane kodem na potrzeby SynDeska | SynDesk | bez ograniczeń | brak |

NASA, ESA, CSA i STScI nie są związane z SynDeskiem i go nie polecają.

`assets/masks` zawiera maski kształtu góry i wieżowców wycięte z tapet `szczyt-i-ksiezyc` i `miasto-noca`. `assets/looks` zawiera zrzuty SynDeska z tymi tapetami.

`assets/masks/auto` zawiera maski pozostałych tapet, policzone tym samym programem, który liczy maski dla zdjęć użytkownika.

## Wykrywanie pierwszego planu (assets/depth)

| Plik | Co to jest | Autor | Licencja | Źródło |
|---|---|---|---|---|
| depth-anything-v2-small-int8.onnx | Depth Anything V2 **Small**, zapis ONNX int8 (commit 4472b7362082ad9968fee890ca0f1e5aca36b93d, sha256 01aa7a23de3f4a0ee1a2bb9997e6918104c85a9f95dea46d27b9b3fb0c6b9001) | Lihe Yang i in.; konwersja: onnx-community | Apache 2.0 (`LICENSE-depth-anything-v2.txt`) | https://huggingface.co/onnx-community/depth-anything-v2-small, oryginał: https://huggingface.co/depth-anything/Depth-Anything-V2-Small |
| ort.wasm.min.js, ort-wasm-simd-threaded.mjs, ort-wasm-simd-threaded.wasm | ONNX Runtime Web 1.31.1 | Microsoft | MIT (`LICENSE-onnxruntime.txt`) | https://www.npmjs.com/package/onnxruntime-web |

Licencja Apache 2.0 dotyczy tylko wersji Small. Większe wersje tego modelu (Base, Large) mają licencję niekomercyjną, więc nie wolno ich tu podmienić.
Model działa na komputerze użytkownika. Zdjęcia nigdzie nie są wysyłane.

## Czcionki (assets/fonts)

Outfit, Manrope, Fraunces, Cormorant Garamond, JetBrains Mono, Unbounded i Barlow Condensed. Każda na licencji SIL Open Font License 1.1; pełne teksty licencji leżą obok w plikach `OFL-*.txt`.

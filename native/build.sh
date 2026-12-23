#!/bin/sh
# Buduje bin/SynDeskBoot.exe (Windows x64) kompilatorem mingw albo llvm-mingw. Uzycie: CC_PREFIX=/sciezka/bin/x86_64-w64-mingw32- sh build.sh [plik wynikowy]
cd "$(dirname "$0")" || exit 1
P=${CC_PREFIX:-x86_64-w64-mingw32-}; O=${1:-../bin/SynDeskBoot.exe}
"${P}windres" boot.rc -O coff -o "$O.res" && "${P}gcc" -Os -Wall -Wextra -Wno-missing-field-initializers -municode -mwindows -s -static boot.c "$O.res" -o "$O" -luser32 -lgdi32 -lshell32 -ladvapi32 -lwtsapi32
r=$?; rm -f "$O.res"; exit $r

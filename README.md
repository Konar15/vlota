# VLOTA

## Jako zwykła aplikacja
- **Gotowa aplikacja:** rozpakuj `VLOTA-Windows.zip` i uruchom `VLOTA.exe` (Node.js nie jest potrzebny).
- **Instalator (.exe) z ikoną na pulpicie:** dwuklik na `BUDUJ-INSTALATOR.bat` → `dist\VLOTA-Setup-1.0.0.exe`. Albo wypchnij tag `v1.0.0` na GitHub – workflow `Build VLOTA Launcher` zbuduje instalator sam.

## Dla developerów
Wymagania: Node.js 18+ (Windows). Najprościej: dwuklik na START.bat (instaluje pakiety i włącza launcher).
    npm install
    npm start        # uruchom launcher
    npm run dist     # instalator .exe (NSIS) w folderze dist/
Struktura: main.js/preload.js (proces Electron), src/js/{views,components,data,state.js,app.js}, src/styles.

## Klipy (instant replay)
Settings → Klipy: włącz, wybierz 15 s / 30 s / 1 min, skrót (domyślnie F8), jakość, dźwięk i źródło obrazu.
Launcher musi zostać otwarty podczas gry. Klipy lądują w Moje wideo\VLOTA Clips. Wymaga `npm install` (ffmpeg-static).
Klipy po zamknięciu launchera: przy włączonym klipowaniu zamknięcie okna chowa launcher do zasobnika (ikona przy zegarze), nagrywanie trwa, a launcher zamyka się razem z grą. Mikrofon jest miksowany z dźwiękiem gry.

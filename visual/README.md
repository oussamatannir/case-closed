# Windows app

A small C# window that hosts the interface from `ui/` and talks to the Mercury engine. It runs offline and needs the Microsoft Edge WebView2 runtime, which Windows 11 includes.

## Build

You need the .NET 8 SDK, Node.js 22 or newer, and a Mercury compiler that targets Windows.

```powershell
cd ui; npm ci; npm run build; cd ..
wsl -d Ubuntu -- bash ./build-windows.sh /path/to/windows-target/bin/mmc hlc.gc.pregen --engine-only
dotnet publish visual/EvidenceRoom.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o "Evidence Room"
```

Keep the `engine`, `web` and `licenses` folders next to `Evidence Room.exe`. Saves and marks are stored in `%LOCALAPPDATA%\CaseClosed\EvidenceRoom`.

## Test

```powershell
& ".\Evidence Room\Evidence Room.exe" --verify "C:\path\to\test-output"
```

This opens the real window, plays all eight cases, a win, a loss, a save and a replay, then writes screenshots and `PASS.txt` or `FAIL.txt`. It uses a separate test save.

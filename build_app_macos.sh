#!/bin/bash
# Sight — build a standalone macOS app (dist/Sight.app), no Python install needed to run it.
# Run this ON a Mac: PyInstaller can't cross-compile, so it won't produce a working build
# from Windows or Linux. On Linux the same script builds the Linux app (dist/Sight/Sight).
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

if ! command -v uv >/dev/null 2>&1; then
  echo "This build script needs uv (https://astral.sh/uv)."
  echo "Install it, then run this file again."
  exit 1
fi

PY=".buildenv/bin/python"
if [ ! -x "$PY" ]; then
  echo "Sight - build: preparing build environment - once, cached in .buildenv"
  uv venv .buildenv --python 3.12
fi

echo "Sight - build: installing dependencies"
uv pip install --python "$PY" \
  "starlette>=0.40" \
  "uvicorn[standard]>=0.32" \
  "pillow>=10.4" \
  "watchdog>=5.0" \
  "imageio-ffmpeg>=0.5" \
  "psd-tools>=1.10" \
  "zstandard>=0.22" \
  "pymupdf>=1.24" \
  "pyinstaller>=6.10" \
  "pyinstaller-hooks-contrib>=2024.9" \
  "usd-core" \
  --only-binary pymupdf
# --only-binary: never compile PyMuPDF from source (slow, and it fails). Newer PyMuPDF releases ship
# no Intel-Mac wheel, so there uv falls back to the newest version that still has one.
if [ "$(uname)" = "Darwin" ]; then
  # The Cocoa event loop of app/macapp.py (Dock reopen / Quit). Without it Sight.app still runs, but its Dock
  # icon shows "not responding".
  uv pip install --python "$PY" "pyobjc-framework-Cocoa>=10.0"
fi

echo "Sight - build: compiling Sight.app (this can take a minute)"
# The bundle icon (app/sight.icns, made by tools/make_app_icons.py). Only on a Mac: the Linux build has no bundle.
ICON_ARGS=()
if [ "$(uname)" = "Darwin" ]; then ICON_ARGS=(--icon "$DIR/app/sight.icns"); fi
# --exclude-module: tkinter is unused; of the USD runtime, app/usdz_convert.py loads only Ar Gf Kind Pcp Plug
# Sdf Sdr Tf Trace Ts Usd UsdGeom UsdShade UsdUI Vt Work (UsdShade pulls UsdUI) - the rest are left out (fewer
# DLLs for the virus scanner on a fresh build's first start). Keep the lists in both build scripts equal.
# Size trims (also in build_exe.bat): tools/pyinstaller_hooks drops PyMuPDF's unused layout models (~49 MB);
# zstandard keeps only its C backend (the cffi one is a second ~12 MB copy). --strip removes debug symbols
# (the USD libraries ship unstripped); Windows has no strip, so build_exe.bat leaves it out.
".buildenv/bin/pyinstaller" Sight.py \
  --name Sight \
  --onedir \
  --windowed \
  --noconfirm \
  --clean \
  --add-data "$DIR/app/static:app/static" \
  --add-data "$DIR/app/initial_filtering.ini:app" \
  "${ICON_ARGS[@]}" \
  --collect-all pxr \
  --additional-hooks-dir "$DIR/tools/pyinstaller_hooks" \
  --strip \
  --exclude-module tkinter \
  --exclude-module pymupdf.layout \
  --exclude-module zstandard.backend_cffi \
  --exclude-module zstandard._cffi \
  --exclude-module pxr.UsdPhysics \
  --exclude-module pxr.UsdVol \
  --exclude-module pxr.UsdLod \
  --exclude-module pxr.UsdValidation \
  --exclude-module pxr.UsdRi \
  --exclude-module pxr.UsdHydra \
  --exclude-module pxr.UsdProc \
  --exclude-module pxr.UsdRender \
  --exclude-module pxr.UsdSemantics \
  --exclude-module pxr.UsdMedia \
  --exclude-module pxr.UsdProfiles \
  --exclude-module pxr.UsdSkel \
  --exclude-module pxr.UsdLux \
  --distpath dist \
  --workpath .buildenv/work \
  --specpath .buildenv

if [ "$(uname)" = "Darwin" ]; then
  # Sight.app keeps its Dock icon and answers the Dock through a Cocoa event loop (app/macapp.py, needs pyobjc).
  # NSAppSleepDisabled keeps App Nap from slowing the server while Sight.app (no window of its own) sits in the
  # background. Editing Info.plist breaks PyInstaller's ad-hoc signature seal, so the bundle is signed ad hoc
  # again (--deep, as PyInstaller itself signs it).
  PLIST="dist/Sight.app/Contents/Info.plist"
  # The name under the Dock icon and in Finder: the bundle stays Sight.app, the display name is the full title.
  /usr/libexec/PlistBuddy -c "Set :NSAppSleepDisabled true" "$PLIST" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Add :NSAppSleepDisabled bool true" "$PLIST"
  /usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName "Sight Media Viewer"' "$PLIST" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c 'Add :CFBundleDisplayName string "Sight Media Viewer"' "$PLIST"
  # In case macOS asks before Sight sends its browser the "reopen" event (Dock click on a minimized window).
  AE_TEXT="Sight brings its own browser window back when you click Sight in the Dock."
  /usr/libexec/PlistBuddy -c "Set :NSAppleEventsUsageDescription \"$AE_TEXT\"" "$PLIST" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Add :NSAppleEventsUsageDescription string \"$AE_TEXT\"" "$PLIST"
  codesign --force --deep --sign - dist/Sight.app
  # A build without pyobjc runs, but brings the "not responding" Dock icon back: say so loudly.
  find dist/Sight.app -name "_objc*.so" | grep -q .     || echo "Sight - build: WARNING - pyobjc is missing from Sight.app; its Dock icon will show 'not responding'"
fi

echo
if [ "$(uname)" = "Darwin" ]; then
  echo "Sight - build: done. dist/Sight.app is ready - copy it anywhere (e.g. /Applications)"
  echo "Sight - build: and double-click it. It isn't signed/notarized by Apple, so Gatekeeper"
  echo "Sight - build: will block the first launch - right-click Sight.app, choose Open, then"
  echo "Sight - build: confirm once; after that it opens normally."
else
  # Same PyInstaller --onedir build elsewhere (Linux): a plain folder, no .app bundle.
  echo "Sight - build: done. dist/Sight/Sight is ready - copy the whole dist/Sight folder anywhere."
fi

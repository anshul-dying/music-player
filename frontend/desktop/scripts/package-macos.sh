#!/usr/bin/env bash
# Builds GaneGan.app with libmpv and its Homebrew dependencies copied inside it, so the
# app runs on Macs without Homebrew, then wraps it in a DMG.
#
# Needs: brew install mpv dylibbundler
set -euo pipefail

cd "$(dirname "$0")/.."

for tool in dylibbundler install_name_tool codesign hdiutil; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. Run: brew install dylibbundler" >&2; exit 1; }
done

export MACOSX_DEPLOYMENT_TARGET="${MACOSX_DEPLOYMENT_TARGET:-15.0}"
pnpm tauri build --bundles app

BUNDLE_DIR=src-tauri/target/release/bundle
APP="$BUNDLE_DIR/macos/GaneGan.app"
BIN="$APP/Contents/MacOS/ganegan-desktop"
FRAMEWORKS="$APP/Contents/Frameworks"

# Copy every non-system library the binary needs (libmpv, ffmpeg, libass and the rest)
# into Contents/Frameworks and rewrite the load paths to point there.
dylibbundler -od -b -x "$BIN" -d "$FRAMEWORKS" -p '@executable_path/../Frameworks/' \
  -s /opt/homebrew/lib -s /usr/local/lib

# dylibbundler rewrites each LC_RPATH to the same Frameworks path, so a file can end up
# listing it twice. dyld on recent macOS refuses to load such a file. Each
# -delete_rpath call drops one copy, so remove all but one.
dedupe_rpaths() {
  local file=$1
  otool -l "$file" |
    awk '/cmd LC_RPATH/ { want = 1 } want && $1 == "path" { print $2; want = 0 }' |
    sort | uniq -c |
    while read -r count path; do
      for ((i = 1; i < count; i++)); do install_name_tool -delete_rpath "$path" "$file"; done
    done
}
for file in "$BIN" "$FRAMEWORKS"/*.dylib; do dedupe_rpaths "$file"; done

# Every rewrite above breaks the signature. Sign the libraries first, then the app.
codesign --force --sign - "$FRAMEWORKS"/*.dylib
codesign --force --sign - "$APP"
codesign --verify --strict "$APP"

leaks=0
for file in "$BIN" "$FRAMEWORKS"/*.dylib; do
  if otool -L "$file" | tail -n +2 | grep -E '/opt/homebrew|/usr/local'; then
    echo "Still linked outside the app: $file" >&2
    leaks=1
  fi
done
[ "$leaks" -eq 0 ] || exit 1

case "$(uname -m)" in
  arm64) ARCH=aarch64 ;;
  *) ARCH=x64 ;;
esac
VERSION=$(node -p "require('./src-tauri/tauri.conf.json').version")
DMG_DIR="$BUNDLE_DIR/dmg"
DMG="$DMG_DIR/GaneGan_${VERSION}_${ARCH}.dmg"
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$DMG_DIR"
cp -R "$APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
hdiutil create -volname GaneGan -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null

echo "App: $APP ($(ls "$FRAMEWORKS" | wc -l | tr -d ' ') bundled libraries)"
echo "DMG: $DMG"

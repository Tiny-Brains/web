#!/bin/sh
# Render public/og-certificate.png from scripts/og-certificate.html at 1200 x 630 for certificate
# Open Graph previews. Run after editing og-certificate.html and commit the PNG.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out="$here/../public/og-certificate.png"

chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$chrome" ] || chrome=$(command -v google-chrome || command -v chromium || command -v chromium-browser)

rm -f "$out"
( perl -e 'alarm 30; exec @ARGV' -- "$chrome" \
  --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check \
  --user-data-dir="$(mktemp -d)" --force-device-scale-factor=1 \
  --window-size=1200,630 --screenshot="$out" "file://$here/og-certificate.html" ) >/dev/null 2>&1 || true

[ -s "$out" ] || { echo "og-certificate.sh: Chrome wrote nothing to $out" >&2; exit 1; }
echo "wrote $out"

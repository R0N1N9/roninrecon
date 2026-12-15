#!/usr/bin/env bash
# Build the github.io mirror of roninrecon.com into a folder.
# Usage: scripts/build-mirror.sh OUT_DIR [MIRROR_URL]
# Copies the site without the custom-domain file and repo-only files, then points
# absolute roninrecon.com links at the mirror so it works if the domain ever lapses.
set -euo pipefail
out=${1:?usage: build-mirror.sh OUT_DIR [MIRROR_URL]}
mirror=${2:-https://r0n1n9.github.io/roninrecon-mirror/}
src=$(cd "$(dirname "$0")/.." && pwd)

rm -rf "$out"; mkdir -p "$out"
cp -a "$src/index.html" "$src/.nojekyll" "$src/content" "$src/media" "$out/"

# Absolute links (canonical, og:url, og:image, any in content JSON) -> mirror.
grep -rlZ --include='*.html' --include='*.json' 'https://\(www\.\)\?roninrecon\.com/' "$out" \
  | xargs -0 -r sed -i -E "s#https://(www\.)?roninrecon\.com/#${mirror}#g"

# On the mirror the footer says what it is and links home (the domain link is added
# after the rewrite on purpose, so it survives it).
python3 - "$out/index.html" <<'PY'
import re, sys
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
note = ('<!--mirror-note--><span class="perm mono">Permanent mirror. Main site: '
        '<a href="https://roninrecon.com">roninrecon.com</a></span><!--/mirror-note-->')
s, n = re.subn(r"<!--mirror-note-->.*?<!--/mirror-note-->", note, s, flags=re.S)
if n != 1:
    sys.exit("error: expected one mirror-note block in index.html")
open(p, "w", encoding="utf-8").write(s)
PY

# A short note so anyone landing in the mirror repo knows what it is.
cat > "$out/README.md" <<MD
# RoninRecon (permanent mirror)

Read-only copy of https://roninrecon.com/, served at ${mirror}.
Built automatically from R0N1N9/roninrecon by .github/workflows/mirror.yml.
Edit the source repo, not this one: every sync replaces this repo's contents.
MD

if grep -r --include='*.html' --include='*.json' 'roninrecon\.com/' "$out" | grep -qv 'mirror-note'; then
  echo "error: absolute roninrecon.com links left in the mirror" >&2
  grep -rn --include='*.html' --include='*.json' 'roninrecon\.com/' "$out" >&2
  exit 1
fi
echo "mirror built in $out ($(du -sh "$out" | cut -f1))"

#!/bin/sh
# Blocks commits that contain the UDOT API key or secret files.
# The key itself is never stored here: every 32-hex token in the staged diff is
# hashed and compared against known key hashes.
set -e
KEY_HASHES="2a150a64daf7a3bfb9c71c2c2ebe50cf94414effbfadc1d4e0800727aaba1319"
fail=0
for f in $(git diff --cached --name-only --diff-filter=ACMR); do
  case "$f" in
    .dev.vars|.dev.vars.*|*.p8|*.p12|google-services.json|GoogleService-Info.plist|service-account*.json)
      [ "$f" = ".dev.vars.example" ] || { echo "✗ refusing to commit secret file: $f"; fail=1; } ;;
  esac
done
tokens=$(git diff --cached -U0 | grep '^+' | grep -oiE '[0-9a-f]{32}' | sort -u || true)
for t in $tokens; do
  h=$(printf '%s' "$t" | tr 'A-F' 'a-f' | shasum -a 256 | cut -d' ' -f1)
  for k in $KEY_HASHES; do
    if [ "$h" = "$k" ]; then echo "✗ staged changes contain the UDOT API key — remove it (use .dev.vars / wrangler secret)."; fail=1; fi
  done
done
exit $fail

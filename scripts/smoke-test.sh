#!/usr/bin/env bash
# Checks a deployed client: the page and its script load, and the API it was built
# for accepts browser calls from it.
#
#   scripts/smoke-test.sh <site-url> <api-url>

set -euo pipefail

SITE_URL="${1:?Usage: smoke-test.sh <site-url> <api-url>}"
API_URL="${2:?Usage: smoke-test.sh <site-url> <api-url>}"

fail() { echo "::error::$*"; exit 1; }
fetch() { curl -fsS --retry 5 --retry-delay 3 --retry-all-errors "$@"; }

page="$(fetch "$SITE_URL/")"
script="$(grep -oE '/assets/[^"]+\.js' <<<"$page" | head -1)" || fail "No script tag in $SITE_URL"
bundle="$(fetch "$SITE_URL$script")"
grep -qF "$API_URL" <<<"$bundle" || fail "The published client does not point at $API_URL"
echo "OK: $SITE_URL serves a client built for $API_URL"

# Send the Origin header a browser would. The API answers with the same origin only if it's allowed.
headers="$(fetch -o /dev/null -D - -H "Origin: $SITE_URL" "$API_URL/api/v1/status")" \
  || fail "$API_URL refused a request from $SITE_URL. Is CORS_ALLOWED_ORIGINS set, and is the API deployed?"
grep -qiF "access-control-allow-origin: $SITE_URL" <<<"$headers" || fail "$API_URL does not allow $SITE_URL"
echo "OK: $API_URL accepts calls from $SITE_URL"

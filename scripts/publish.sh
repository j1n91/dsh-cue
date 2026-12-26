#!/usr/bin/env bash
# Publish dsh-cue to npm using web 2FA authorization.
#
# Plain `npm publish` exits with EOTP and masks the auth URL; `--json` exposes
# the real `authUrl`. This script opens it in Chrome and retries until publish
# completes, so you only need to approve in the browser.
#
# Env overrides: DSH_CUE_PUBLISH_TRIES (default 40), DSH_CUE_PUBLISH_DELAY (default 6s).

set -uo pipefail
cd "$(dirname "$0")/.."

log=/tmp/dsh-cue-npm-publish.json
# The log can hold the web-authorization URL, so it never outlives the script.
trap 'rm -f "$log"' EXIT
tries=${DSH_CUE_PUBLISH_TRIES:-40}
delay=${DSH_CUE_PUBLISH_DELAY:-6}

succeeded() {
  # `+ dsh-cue@x.y.z` is a completed publish; "being processed" is npm accepting it for
  # validation. Either one means the authorization worked.
  grep -qE '^\+ dsh-cue@|being processed' "$log" 2>/dev/null
}

for ((i = 1; i <= tries; i++)); do
  npm publish --json >"$log" 2>&1

  if succeeded; then
    echo "dsh-cue published on attempt $i"
    grep -E '^\+ dsh-cue@|being processed' "$log" | tail -2
    exit 0
  fi

  if [ "$i" -eq 1 ]; then
    url=$(grep -o '"authUrl": *"[^"]*"' "$log" | head -1 | sed 's/.*: *"//; s/"$//')
    if [ -z "$url" ]; then
      echo "no authUrl in the first attempt; publishing failed for another reason:" >&2
      tail -8 "$log" >&2
      exit 1
    fi
    echo "authorizing in Chrome: $url"
    open -a "Google Chrome" "$url" 2>/dev/null || open "$url"
    echo "retrying until the authorization lands (no action needed from you)..."
  fi

  sleep "$delay"
done

echo "publish did not complete within $tries attempts; last output:" >&2
tail -8 "$log" >&2
exit 1
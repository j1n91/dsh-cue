#!/usr/bin/env bash
# Publish dsh-cue to npm, driving npm's web authorization without waiting for a human report.
#
# The account uses auth-and-writes 2FA, so a plain `npm publish` always answers EOTP.
# npm masks the authorization id in its normal output (`https://www.npmjs.com/auth/cli/***`)
# and exits immediately, so the only usable address comes from `--json`'s `authUrl`.
#
# Flow: publish once with --json, open that authUrl in Chrome, then keep retrying the publish
# until one succeeds. The operator only has to confirm in the browser; nothing else is asked
# of them, and no "tell me when you are done" round trip is needed.
#
# Override the budget with DSH_CUE_PUBLISH_TRIES (default 40) and DSH_CUE_PUBLISH_DELAY
# (default 6 seconds), which is roughly four minutes.

set -uo pipefail
cd "$(dirname "$0")/.."

log=/tmp/dsh-cue-npm-publish.json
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
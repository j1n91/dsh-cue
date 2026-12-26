#!/usr/bin/env bash
# Publish dsh-cue to npm, driving npm's web authorization end to end.
#
# The account uses auth-and-writes 2FA, so `npm publish` answers EOTP. Every attempt
# mints a fresh authId, which means approving an earlier authUrl never authorizes a
# later attempt: retrying the publish is useless. The only flow that works is
#   1. publish once and read that attempt's authUrl / doneUrl,
#   2. let a human approve authUrl in the browser,
#   3. poll doneUrl for the one-time token and spend it on a single publish.
# The doneUrl token is single-use -- reading it consumes it -- so it is fetched and
# spent in the same step.
#
# Run `npm login --auth-type=web` once beforehand; this script does not log in.
#
# Usage:
#   ./scripts/publish.sh            publish
#   ./scripts/publish.sh --dry-run  render the tarball without publishing
#
# Environment overrides: DSH_CUE_AUTH_TRIES (default 90) and DSH_CUE_AUTH_DELAY
# (default 2 seconds), roughly three minutes of waiting for the browser approval.

set -uo pipefail
cd "$(dirname "$0")/.."

# ~/.npm can hold root-owned files that make npm fail with EPERM, so keep the cache
# private to this run; the whole directory is removed on exit.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export npm_config_cache="$tmp/cache"
log="$tmp/publish.json"
result="$tmp/publish.log"

auth_tries=${DSH_CUE_AUTH_TRIES:-90}
auth_delay=${DSH_CUE_AUTH_DELAY:-2}

die() {
  echo "$*" >&2
  exit 1
}

# Pull one string field out of npm's JSON error block. The prepack output lands in the
# same stream, so match the field instead of parsing the whole document.
field() {
  grep -o "\"$1\": *\"[^\"]*\"" "$2" 2>/dev/null | head -1 | sed 's/.*: *"//; s/"$//'
}

# Publishing a dirty tree or an untagged version ships something nobody can review.
if [ -n "$(git status --porcelain)" ]; then
  die "working tree is not clean; commit first:
$(git status --short)"
fi

version=$(node -p "JSON.parse(require('node:fs').readFileSync('package.json', 'utf8')).version")
git rev-parse -q --verify "refs/tags/v$version" >/dev/null \
  || die "tag v$version does not exist; create and push it before publishing"

if [ "${1:-}" = "--dry-run" ]; then
  npm publish --dry-run
  exit $?
fi

# First attempt: either it publishes outright, or it asks for web authorization.
npm publish --json >"$log" 2>&1
if [ $? -eq 0 ]; then
  echo "dsh-cue@$version published on the first attempt"
  exit 0
fi

auth_url=$(field authUrl "$log")
done_url=$(field doneUrl "$log")
if [ -z "$auth_url" ] || [ -z "$done_url" ]; then
  echo "publish failed before authorization; last output:" >&2
  tail -20 "$log" >&2
  echo "if this is E404 / E401, run 'npm login --auth-type=web' first" >&2
  exit 1
fi

echo "approve in the browser: $auth_url"
open -a "Google Chrome" "$auth_url" 2>/dev/null || open "$auth_url"
echo "waiting for the approval (no action needed from you)..."

token=""
for ((i = 1; i <= auth_tries; i++)); do
  token=$(curl -s -m 15 "$done_url" | grep -o '"token": *"[^"]*"' | head -1 | sed 's/.*: *"//; s/"$//')
  [ -n "$token" ] && break
  sleep "$auth_delay"
done
[ -n "$token" ] || die "no approval within $auth_tries attempts; nothing was published"

echo "approval received; publishing"
npm publish --otp="$token" >"$result" 2>&1
rc=$?
grep -v '^✔' "$result" | tail -20
exit $rc

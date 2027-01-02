#!/usr/bin/env bash
# Runs the local Hugo dev server.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$repo_root"

command -v hugo >/dev/null || { echo "hugo is required (install hint: brew install hugo)" >&2; exit 1; }

pinned_version="$(<"$repo_root/bin/hugo-version")"
hugo_version_output="$(hugo version)"

[[ "$hugo_version_output" == *"v${pinned_version}"* ]] || {
  echo "warning: hugo on PATH ($hugo_version_output) does not match pinned v${pinned_version} (see bin/hugo-version)" >&2
}

node bin/prepare-og-assets.mjs
exec hugo server "$@"

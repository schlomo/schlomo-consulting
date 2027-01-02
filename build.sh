#!/usr/bin/env bash
# Builds the static site with Hugo and runs local HTML, link, redirect, and
# metadata checks over public/. Identical on laptop and CI.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$repo_root"

base_url=""
production=false
out_dir="public"

while getopts "b:p" opt; do
  case "$opt" in
    b) base_url="$OPTARG" ;;
    p) production=true ;;
    *) echo "usage: $0 [-b baseURL] [-p]" >&2; exit 1 ;;
  esac
done

command -v hugo >/dev/null || { echo "hugo is required (install hint: brew install hugo)" >&2; exit 1; }
command -v node >/dev/null || { echo "node is required" >&2; exit 1; }

pinned_version="$(<"$repo_root/bin/hugo-version")"
hugo_version_output="$(hugo version)"

[[ "$hugo_version_output" == *"v${pinned_version}"* ]] || {
  echo "warning: hugo on PATH ($hugo_version_output) does not match pinned v${pinned_version} (see bin/hugo-version)" >&2
}

hugo_args=(build --cleanDestinationDir --gc --minify --destination "$out_dir")
[[ -n "$base_url" ]] && hugo_args+=(-b "$base_url")

if "$production"; then
  hugo_args+=(--environment production)
else
  hugo_args+=(--environment development)
fi

node bin/prepare-og-assets.mjs
hugo "${hugo_args[@]}"
node bin/write-favicon-ico.mjs "$out_dir"

if "$production"; then
  node bin/check-site.mjs "$out_dir" --production
else
  node bin/check-site.mjs "$out_dir"
fi

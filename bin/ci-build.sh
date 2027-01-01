#!/usr/bin/env bash
# CI entry point for Cloudflare Workers Builds and GitHub Actions.
# Installs the pinned Hugo release (bin/hugo-version) into .cache/bin with
# SHA-256 verification, then runs ./build.sh.
#
# Production builds (-p) run only when WORKERS_CI_BRANCH=main (or
# GITHUB_REF=refs/heads/main); all other branches build in development mode
# with <meta name="robots" content="noindex"> for safe PR previews.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HUGO_VERSION="$(<"$repo_root/bin/hugo-version")"

install_dir="$repo_root/.cache/bin"
hugo_bin="$install_dir/hugo"
release_url="https://github.com/gohugoio/hugo/releases/download/v${HUGO_VERSION}"

run_build() {
  export PATH="$install_dir:$PATH"
  if [[ "${WORKERS_CI_BRANCH:-}" == "main" ]] || [[ "${GITHUB_REF:-}" == "refs/heads/main" && "${GITHUB_EVENT_NAME:-}" != "pull_request" ]]; then
    echo "mode: production build" >&2
    exec bash "$repo_root/build.sh" -p
  else
    echo "mode: non-production preview build (noindex)" >&2
    exec bash "$repo_root/build.sh"
  fi
}

if [[ -x "$hugo_bin" ]] && "$hugo_bin" version | grep -q "v${HUGO_VERSION}"; then
  echo "hugo v${HUGO_VERSION} already cached" >&2
  run_build
fi

command -v curl >/dev/null || { echo "curl is required to install hugo" >&2; exit 1; }
command -v sha256sum >/dev/null || { echo "sha256sum is required to verify the hugo download" >&2; exit 1; }

work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

checksums_file="$work_dir/checksums.txt"
curl -fsSL -o "$checksums_file" "${release_url}/hugo_${HUGO_VERSION}_checksums.txt"

verify_checksum() {
  local file="$1" asset_name="$2" expected actual
  expected="$(awk -v f="$asset_name" '$2 == f {print $1}' "$checksums_file")"
  [[ -n "$expected" ]] || { echo "no checksum entry for $asset_name in checksums file" >&2; exit 1; }
  actual="$(sha256sum "$file" | awk '{print $1}')"
  [[ "$expected" == "$actual" ]] || {
    echo "checksum mismatch for $asset_name: expected $expected, got $actual" >&2
    exit 1
  }
}

arch="$(uname -m)"
case "$arch" in
  x86_64|amd64) asset="hugo_${HUGO_VERSION}_linux-amd64.tar.gz" ;;
  aarch64|arm64) asset="hugo_${HUGO_VERSION}_linux-arm64.tar.gz" ;;
  *) echo "unsupported architecture: $arch" >&2; exit 1 ;;
esac

asset_path="$work_dir/$asset"
curl -fsSL -o "$asset_path" "${release_url}/${asset}"
verify_checksum "$asset_path" "$asset"

tar -xzf "$asset_path" -C "$work_dir" hugo

mkdir -p "$install_dir"
install -m 755 "$work_dir/hugo" "$hugo_bin"
echo "installed: $("$hugo_bin" version)" >&2

run_build

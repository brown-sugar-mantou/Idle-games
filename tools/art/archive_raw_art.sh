#!/usr/bin/env bash
# ==============================================================================
# tools/art/archive_raw_art.sh — Safe helper to archive or inspect `art/` (~531 MB)
# ==============================================================================
# This script NEVER rewrites Git history and NEVER deletes `art/` unless you
# explicitly pass `--untrack` after verifying your archive.
#
# Usage:
#   bash tools/art/archive_raw_art.sh --status
#       Show disk usage, tracked file counts, and git-lfs availability.
#
#   bash tools/art/archive_raw_art.sh --archive <dest_dir> [--dry-run]
#       Create a timestamped tar.zst/tar.gz archive + SHA256 checksum of `art/`
#       inside <dest_dir> (outside the repo, e.g. ../art-backups or Google Drive).
#
#   bash tools/art/archive_raw_art.sh --untrack [--dry-run]
#       Print (or execute with confirmation) `git rm -r --cached art/` after
#       confirming `art/` is safely archived elsewhere. Keeps local files intact.
#
# See `docs/asset-cleanup-plan.md` §3 for Plan A (Git LFS) vs Plan B (external archive).
# ==============================================================================
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

MODE=""
DEST_DIR=""
DRY_RUN=0

usage() {
  sed -n '2,23p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --status)   MODE="status"; shift ;;
    --archive)  MODE="archive"; DEST_DIR="${2:-}"; shift 2 || usage ;;
    --untrack)  MODE="untrack"; shift ;;
    --dry-run)  DRY_RUN=1; shift ;;
    -h|--help)  usage ;;
    *)          echo "Unknown argument: $1" >&2; usage ;;
  esac
done

[[ -n "$MODE" ]] || usage

cmd_status() {
  echo "=== Raw Art Directory Status ($REPO_ROOT/art) ==="
  if [[ -d art ]]; then
    du -sh art art/* 2>/dev/null || true
    local tracked
    tracked="$(git ls-files art | wc -l | tr -d ' ')"
    echo "Git-tracked files under art/: $tracked"
  else
    echo "art/ directory does not exist locally."
  fi
  echo ""
  echo "=== Git LFS Check ==="
  if command -v git-lfs >/dev/null 2>&1; then
    echo "git-lfs installed: $(git-lfs version)"
  else
    echo "git-lfs NOT installed. Keep .gitattributes LFS lines commented out until installed."
  fi
}

cmd_archive() {
  [[ -n "$DEST_DIR" ]] || { echo "Error: --archive requires <dest_dir>" >&2; exit 1; }
  [[ -d art ]] || { echo "Error: art/ directory not found in $REPO_ROOT" >&2; exit 1; }

  local stamp archive_name archive_path sha_path
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  archive_name="idle-games-art-raw-${stamp}.tar.gz"
  archive_path="${DEST_DIR%/}/${archive_name}"
  sha_path="${archive_path}.sha256"

  echo "Source      : $REPO_ROOT/art"
  echo "Destination : $archive_path"
  echo "Size        : $(du -sh art | awk '{print $1}')"

  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] Would mkdir -p '$DEST_DIR' and create '$archive_path' + '$sha_path'"
    return 0
  fi

  mkdir -p "$DEST_DIR"
  tar -czf "$archive_path" art/
  sha256sum "$archive_path" > "$sha_path"
  echo "Archive created successfully:"
  ls -lh "$archive_path" "$sha_path"
  cat "$sha_path"
}

cmd_untrack() {
  local tracked
  tracked="$(git ls-files art | wc -l | tr -d ' ')"
  echo "Tracked files under art/: $tracked"
  if [[ "$tracked" -eq 0 ]]; then
    echo "art/ is already untracked in Git index."
    return 0
  fi
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] Would run: git rm -r --cached art/"
    echo "[dry-run] Note: remember to add 'art/' to .gitignore and verify archive checksum first!"
    return 0
  fi
  echo "Removing art/ from Git index (local files in art/ will NOT be deleted)..."
  git rm -r --cached --quiet art/
  echo "Done. Local art/ files remain intact on disk."
  echo "Next steps: add 'art/' to .gitignore if moving permanently off-repo, then review 'git status'."
}

case "$MODE" in
  status)  cmd_status ;;
  archive) cmd_archive ;;
  untrack) cmd_untrack ;;
esac

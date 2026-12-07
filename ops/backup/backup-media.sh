#!/usr/bin/env bash
# Back up the RustFS media bucket (store images) to Backblaze B2.
#
#   b2:$B2_BUCKET/media/current/          mirror of the live bucket
#   b2:$B2_BUCKET/media/archive/<stamp>/  files deleted or overwritten in that run
#
# Nothing is ever lost on the first sync: a file removed from RustFS moves to
# media/archive/ and is kept for MEDIA_ARCHIVE_RETENTION_DAYS.
#
# Usage: backup-media.sh [--dry-run]
source "$(dirname "$0")/lib.sh"

require_cmds rclone
require_vars RUSTFS_ENDPOINT RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY RUSTFS_BUCKET \
             B2_KEY_ID B2_APP_KEY B2_BUCKET

DRY=()
[[ "${1:-}" == "--dry-run" ]] && DRY=(--dry-run)

SRC="rustfs:$RUSTFS_BUCKET"
DST="b2:$B2_BUCKET/media/current"
ARCHIVE="b2:$B2_BUCKET/media/archive/$STAMP"

# Guard against syncing an empty or unreachable source, which would move the
# whole backup into the archive.
SRC_COUNT="$(rclone size "$SRC" --json | sed -n 's/.*"count":\([0-9]*\).*/\1/p')"
[[ -n "$SRC_COUNT" ]] || die "could not read $SRC"
if [[ "$SRC_COUNT" -eq 0 && "${ALLOW_EMPTY_SOURCE:-0}" != 1 ]]; then
  die "$SRC has 0 objects; refusing to sync (set ALLOW_EMPTY_SOURCE=1 to override)"
fi

log "Syncing $SRC ($SRC_COUNT objects) -> $DST"
rclone sync "$SRC" "$DST" \
  --backup-dir "$ARCHIVE" \
  --fast-list \
  --transfers 8 \
  --checkers 16 \
  --stats-one-line --stats 60s \
  "${DRY[@]}"

if [[ ${#DRY[@]} -eq 0 ]]; then
  log "Verifying sizes and names"
  rclone check "$SRC" "$DST" --size-only --one-way --fast-list

  # Write a manifest next to the mirror so a restore can be checked without RustFS.
  rclone lsjson -R --files-only --hash "$SRC" \
    | rclone rcat "b2:$B2_BUCKET/media/manifests/$STAMP.json"

  log "Pruning archive and manifests older than ${MEDIA_ARCHIVE_RETENTION_DAYS:-90} days"
  rclone delete "b2:$B2_BUCKET/media/archive" --min-age "${MEDIA_ARCHIVE_RETENTION_DAYS:-90}d" --rmdirs
  rclone delete "b2:$B2_BUCKET/media/manifests" --min-age "${MEDIA_ARCHIVE_RETENTION_DAYS:-90}d"
fi

log "Media backup done"

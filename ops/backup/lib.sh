#!/usr/bin/env bash
# Shared setup for the backup scripts. Sourced, not run directly.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Config: $BACKUP_ENV, else /etc/techx-backup/backup.env, else ops/backup/backup.env
if [[ -z "${BACKUP_ENV:-}" ]]; then
  if [[ -f /etc/techx-backup/backup.env ]]; then
    BACKUP_ENV=/etc/techx-backup/backup.env
  else
    BACKUP_ENV="$SCRIPT_DIR/backup.env"
  fi
fi
if [[ ! -f "$BACKUP_ENV" ]]; then
  echo "Config not found: $BACKUP_ENV (copy backup.env.example and fill it in)" >&2
  exit 1
fi
set -a
# shellcheck disable=SC1090
source "$BACKUP_ENV"
set +a

log() { echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"; }
die() { log "ERROR: $*" >&2; exit 1; }

require_vars() {
  local v
  for v in "$@"; do
    [[ -n "${!v:-}" ]] || die "$v is not set in $BACKUP_ENV"
  done
}

require_cmds() {
  local c
  for c in "$@"; do
    command -v "$c" >/dev/null 2>&1 || die "'$c' is not installed"
  done
}

# rclone remotes defined through environment variables, so no rclone.conf is needed.
#   rustfs:  RustFS over the S3 API
#   b2:      Backblaze B2 native API
export RCLONE_CONFIG_RUSTFS_TYPE=s3
export RCLONE_CONFIG_RUSTFS_PROVIDER=Other
export RCLONE_CONFIG_RUSTFS_ENDPOINT="${RUSTFS_ENDPOINT:-}"
export RCLONE_CONFIG_RUSTFS_ACCESS_KEY_ID="${RUSTFS_ACCESS_KEY:-}"
export RCLONE_CONFIG_RUSTFS_SECRET_ACCESS_KEY="${RUSTFS_SECRET_KEY:-}"
export RCLONE_CONFIG_RUSTFS_FORCE_PATH_STYLE=true
export RCLONE_CONFIG_B2_TYPE=b2
export RCLONE_CONFIG_B2_ACCOUNT="${B2_KEY_ID:-}"
export RCLONE_CONFIG_B2_KEY="${B2_APP_KEY:-}"
# Keep hard deletes off: B2 bucket lifecycle rules decide when old versions disappear.
export RCLONE_CONFIG_B2_HARD_DELETE=false

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

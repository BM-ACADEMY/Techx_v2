#!/usr/bin/env bash
# One-time server setup for the nightly offsite backup. Run as root ON THE SERVER:
#
#   sudo ops/backup/setup-server.sh            # save key, check bucket, install cron
#   sudo ops/backup/setup-server.sh --run-now  # ...then run the first backup and the restore drill
#
# The Backblaze key is typed at a hidden prompt. It is never echoed, never passed as a
# command-line argument, and only written to a root-only file (/etc/techx-backup/backup.env).
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONF_DIR=/etc/techx-backup
CONF="$CONF_DIR/backup.env"
CRON=/etc/cron.d/techx-backup
LOG=/var/log/techx-backup.log
BUCKET=bmtechx-store-backups-2611

[[ $EUID -eq 0 ]] || { echo "Run as root (sudo)." >&2; exit 1; }
for c in rclone mongodump mongorestore mongosh python3; do
  command -v "$c" >/dev/null || { echo "'$c' is not installed; see ops/backup/README.md" >&2; exit 1; }
done

mkdir -p "$CONF_DIR"
chown root:root "$CONF_DIR"
chmod 700 "$CONF_DIR"
[[ -f "$CONF" ]] || cp "$SCRIPT_DIR/backup.env.example" "$CONF"

# Replace one KEY=value line using only shell builtins, so values never show up in `ps`.
set_var() {
  local key="$1" val="$2" tmp
  tmp="$(mktemp "$CONF_DIR/.backup.env.XXXXXX")"
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" == "$key="* ]] || printf '%s\n' "$line"
  done < "$CONF" > "$tmp"
  printf '%s=%s\n' "$key" "$val" >> "$tmp"
  mv "$tmp" "$CONF"
}

current() { sed -n "s/^$1=//p" "$CONF" | tail -1; }

if [[ -n "$(current B2_APP_KEY)" ]]; then
  read -rp "A Backblaze key is already saved. Replace it? [y/N] " ans
else
  ans=y
fi
if [[ "$ans" =~ ^[Yy]$ ]]; then
  read -rp  "Backblaze keyID: " key_id
  read -rsp "Backblaze applicationKey (hidden): " app_key; echo
  [[ -n "$key_id" && -n "$app_key" ]] || { echo "Both values are required." >&2; exit 1; }
  set_var B2_KEY_ID "$key_id"
  set_var B2_APP_KEY "$app_key"
  unset key_id app_key
fi
set_var B2_BUCKET "$BUCKET"

chown root:root "$CONF"
chmod 600 "$CONF"
echo "Saved $CONF ($(stat -c '%U:%G %a' "$CONF"))"

# Everything else (RustFS keys, MongoDB URI) must be filled in too.
missing=()
for v in RUSTFS_ENDPOINT RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY RUSTFS_BUCKET RUSTFS_DRILL_BUCKET \
         MONGODB_URI MONGO_DB_NAME MONGO_DRILL_DB_NAME; do
  [[ -n "$(current "$v")" ]] || missing+=("$v")
done
if (( ${#missing[@]} )); then
  echo "Still empty in $CONF: ${missing[*]}"
  echo "Edit it (sudo nano $CONF), then run this script again."
  exit 1
fi

export BACKUP_ENV="$CONF"
echo "Checking access to b2:$BUCKET ..."
bash -c "source '$SCRIPT_DIR/lib.sh'; rclone lsf 'b2:$BUCKET' --max-depth 1 >/dev/null" \
  || { echo "Cannot reach the bucket with this key. Check the key and that it is allowed on $BUCKET." >&2; exit 1; }
echo "Bucket reachable."

chmod +x "$SCRIPT_DIR"/*.sh
cat > "$CRON" <<EOF
# Nightly offsite backup to Backblaze B2 ($BUCKET). Installed by ops/backup/setup-server.sh
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
BACKUP_ENV=$CONF
15 2 * * * root $SCRIPT_DIR/backup-db.sh     >> $LOG 2>&1
45 2 * * * root $SCRIPT_DIR/backup-media.sh  >> $LOG 2>&1
30 4 1 * * root $SCRIPT_DIR/restore-drill.sh >> $LOG 2>&1
EOF
chmod 644 "$CRON"
touch "$LOG"; chmod 600 "$LOG"
echo "Installed $CRON (database 02:15, media 02:45 nightly; restore drill 04:30 on the 1st)."

if [[ "${1:-}" == "--run-now" ]]; then
  echo "Running first backup and restore drill (output also in $LOG) ..."
  {
    "$SCRIPT_DIR/backup-db.sh"
    "$SCRIPT_DIR/backup-media.sh"
    bash -c "source '$SCRIPT_DIR/lib.sh'; rclone ls 'b2:$BUCKET/db'"
    "$SCRIPT_DIR/restore-drill.sh" all
  } 2>&1 | tee -a "$LOG"
  exit "${PIPESTATUS[0]}"
fi
echo "Done. To run the first backup and drill now: sudo $0 --run-now"

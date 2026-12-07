#!/usr/bin/env bash
# Dump MongoDB and upload it to Backblaze B2.
#
#   b2:$B2_BUCKET/db/<db>-<stamp>.archive.gz   mongodump --archive --gzip
#   b2:$B2_BUCKET/db/<db>-<stamp>.counts.json  document count per collection
#
# The dump streams straight to B2; nothing is written to local disk.
#
# Usage: backup-db.sh
source "$(dirname "$0")/lib.sh"

require_cmds rclone mongodump mongosh
require_vars MONGODB_URI MONGO_DB_NAME B2_KEY_ID B2_APP_KEY B2_BUCKET

BASE="db/${MONGO_DB_NAME}-${STAMP}"

log "Counting documents in $MONGO_DB_NAME"
mongosh "$MONGODB_URI" --quiet --eval "
  const d = db.getSiblingDB('$MONGO_DB_NAME');
  const out = {};
  d.getCollectionNames().sort().forEach(c => { out[c] = d.getCollection(c).countDocuments(); });
  print(JSON.stringify(out));
" | rclone rcat "b2:$B2_BUCKET/$BASE.counts.json"

log "Dumping $MONGO_DB_NAME -> b2:$B2_BUCKET/$BASE.archive.gz"
mongodump --uri="$MONGODB_URI" --db="$MONGO_DB_NAME" --archive --gzip \
  | rclone rcat "b2:$B2_BUCKET/$BASE.archive.gz"

SIZE="$(rclone size "b2:$B2_BUCKET/$BASE.archive.gz" --json | sed -n 's/.*"bytes":\([0-9]*\).*/\1/p')"
[[ "${SIZE:-0}" -gt 0 ]] || die "uploaded dump is empty"
log "Uploaded $SIZE bytes"

log "Pruning dumps older than ${DB_RETENTION_DAYS:-30} days"
rclone delete "b2:$B2_BUCKET/db" --min-age "${DB_RETENTION_DAYS:-30}d"

log "Database backup done"

#!/usr/bin/env bash
# Restore drill: prove the B2 backups can be restored, without touching live data.
#
#   media: copy b2:media/current -> rustfs:$RUSTFS_DRILL_BUCKET, then compare every
#          file byte for byte against the backup and against the latest manifest.
#   db:    restore the latest dump into $MONGO_DRILL_DB_NAME and compare
#          document counts with the counts saved at backup time.
#
# Usage: restore-drill.sh [media|db|all]   (default: all)
# Exit code 0 = drill passed.
source "$(dirname "$0")/lib.sh"

WHAT="${1:-all}"
FAILED=0

drill_media() {
  require_cmds rclone
  require_vars RUSTFS_BUCKET RUSTFS_DRILL_BUCKET B2_BUCKET
  [[ "$RUSTFS_DRILL_BUCKET" != "$RUSTFS_BUCKET" ]] \
    || die "RUSTFS_DRILL_BUCKET must differ from the live bucket"

  local src="b2:$B2_BUCKET/media/current"
  local dst="rustfs:$RUSTFS_DRILL_BUCKET"

  log "MEDIA: emptying drill bucket $dst"
  rclone mkdir "$dst"
  rclone purge "$dst" 2>/dev/null || true
  rclone mkdir "$dst"

  log "MEDIA: restoring $src -> $dst"
  rclone copy "$src" "$dst" --fast-list --transfers 8 --stats-one-line --stats 60s

  log "MEDIA: byte-for-byte check of restored files"
  if ! rclone check "$src" "$dst" --download --fast-list; then
    log "MEDIA: FAIL - restored files differ from backup"
    FAILED=1; return
  fi

  # Compare against what RustFS held at the last backup (names, sizes, MD5 where present).
  local manifest
  manifest="$(rclone lsf "b2:$B2_BUCKET/media/manifests" --files-only | sort | tail -1)"
  if [[ -z "$manifest" ]]; then
    log "MEDIA: no manifest found; skipping manifest comparison"
  else
    log "MEDIA: comparing with manifest $manifest"
    local tmp; tmp="$(mktemp -d)"
    rclone cat "b2:$B2_BUCKET/media/manifests/$manifest" > "$tmp/expected.json"
    rclone lsjson -R --files-only --hash "$dst" > "$tmp/restored.json"
    if ! python3 - "$tmp/expected.json" "$tmp/restored.json" <<'PY'
import json, sys
exp = {f["Path"]: f for f in json.load(open(sys.argv[1]))}
got = {f["Path"]: f for f in json.load(open(sys.argv[2]))}
missing = sorted(set(exp) - set(got))
bad = []
for p in set(exp) & set(got):
    e, g = exp[p], got[p]
    if e["Size"] != g["Size"]:
        bad.append(p); continue
    em, gm = (e.get("Hashes") or {}).get("md5"), (g.get("Hashes") or {}).get("md5")
    if em and gm and em != gm:
        bad.append(p)
print(f"manifest files: {len(exp)}  restored: {len(got)}  missing: {len(missing)}  mismatched: {len(bad)}")
for p in (missing + bad)[:20]:
    print("  ", p)
sys.exit(1 if missing or bad else 0)
PY
    then
      log "MEDIA: FAIL - restore does not match manifest"
      FAILED=1
    fi
    rm -rf "$tmp"
  fi

  if [[ $FAILED -eq 0 ]]; then log "MEDIA: PASS"; fi
}

drill_db() {
  require_cmds rclone mongorestore mongosh python3
  require_vars MONGODB_URI MONGO_DB_NAME MONGO_DRILL_DB_NAME B2_BUCKET
  [[ "$MONGO_DRILL_DB_NAME" != "$MONGO_DB_NAME" ]] \
    || die "MONGO_DRILL_DB_NAME must differ from the live database"

  local latest
  latest="$(rclone lsf "b2:$B2_BUCKET/db" --files-only --include "${MONGO_DB_NAME}-*.archive.gz" | sort | tail -1)"
  [[ -n "$latest" ]] || die "no database dump found in b2:$B2_BUCKET/db"
  local counts="${latest%.archive.gz}.counts.json"

  log "DB: restoring $latest into $MONGO_DRILL_DB_NAME"
  rclone cat "b2:$B2_BUCKET/db/$latest" \
    | mongorestore --uri="$MONGODB_URI" --archive --gzip --drop \
        --nsInclude="${MONGO_DB_NAME}.*" \
        --nsFrom="${MONGO_DB_NAME}.*" --nsTo="${MONGO_DRILL_DB_NAME}.*"

  log "DB: comparing document counts with $counts"
  local tmp; tmp="$(mktemp -d)"
  rclone cat "b2:$B2_BUCKET/db/$counts" > "$tmp/expected.json"
  mongosh "$MONGODB_URI" --quiet --eval "
    const d = db.getSiblingDB('$MONGO_DRILL_DB_NAME');
    const out = {};
    d.getCollectionNames().sort().forEach(c => { out[c] = d.getCollection(c).countDocuments(); });
    print(JSON.stringify(out));
  " > "$tmp/restored.json"
  if python3 - "$tmp/expected.json" "$tmp/restored.json" <<'PY'
import json, sys
exp, got = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
# Counts are taken just before the dump, so documents inserted while it runs can
# make the restored count higher. Fewer documents, or a missing collection, fails.
ok = True
for c in sorted(set(exp) | set(got)):
    e, g = exp.get(c), got.get(c)
    if e is None or g is None or g < e:
        flag, good = "MISMATCH", False
    elif g > e:
        flag, good = f"ok (+{g - e} written during dump)", True
    else:
        flag, good = "ok", True
    ok &= good
    print(f"  {c:30} backup={e}  restored={g}  {flag}")
sys.exit(0 if ok else 1)
PY
  then
    log "DB: PASS"
  else
    log "DB: FAIL - document counts differ"
    FAILED=1
  fi
  rm -rf "$tmp"

  if [[ "${KEEP_DRILL_DB:-0}" != 1 ]]; then
    log "DB: dropping $MONGO_DRILL_DB_NAME"
    mongosh "$MONGODB_URI" --quiet --eval "db.getSiblingDB('$MONGO_DRILL_DB_NAME').dropDatabase()" >/dev/null
  fi
}

case "$WHAT" in
  media) drill_media ;;
  db)    drill_db ;;
  all)   drill_media; drill_db ;;
  *)     die "usage: $0 [media|db|all]" ;;
esac

if [[ $FAILED -eq 0 ]]; then
  log "RESTORE DRILL PASSED ($WHAT)"
else
  log "RESTORE DRILL FAILED ($WHAT)"
  exit 1
fi

# Backups: RustFS media and MongoDB to Backblaze B2

These scripts back up the store images in RustFS and the MongoDB database to one Backblaze B2 bucket, and check that a backup can actually be restored.

**This is production work and is run by hand.** Nothing here runs on its own until someone installs it on the server. The restore drill writes only to a scratch bucket and a scratch database, and refuses to start if either name matches the live one.

| Script | What it does |
| --- | --- |
| `backup-media.sh` | Syncs the RustFS bucket to `b2:<bucket>/media/current/`. Files deleted or overwritten in RustFS move to `media/archive/<time>/` instead of disappearing. Writes a file manifest to `media/manifests/` on every run. |
| `backup-db.sh` | Streams `mongodump --archive --gzip` to `b2:<bucket>/db/`, plus a `.counts.json` with document counts per collection. |
| `restore-drill.sh` | Restores media into `RUSTFS_DRILL_BUCKET` and the latest dump into `MONGO_DRILL_DB_NAME`, then checks them. Exits 0 only if the drill passes. |

Layout in B2:

```
<B2_BUCKET>/
  media/current/              mirror of the RustFS bucket
  media/archive/<time>/       files removed or replaced in that run (kept 90 days)
  media/manifests/<time>.json list of files with size and MD5 at backup time
  db/bmtechx-<time>.archive.gz
  db/bmtechx-<time>.counts.json
```

## Quick setup: `setup-server.sh`

Backblaze bucket: **`bmtechx-store-backups-2611`**. The key comes privately from Kamar and is typed only at the server prompt, never in chat, tickets or the repo.

```sh
sudo ops/backup/setup-server.sh            # asks for the key (hidden), writes /etc/techx-backup/backup.env (root, 600),
                                           # checks the bucket, installs /etc/cron.d/techx-backup
sudo nano /etc/techx-backup/backup.env     # fill in RustFS keys and MongoDB URI if it says they are missing, then rerun
sudo ops/backup/setup-server.sh --run-now  # also runs the first database and media backup, lists the dumps, runs the drill
```

Done when the output lists a `db/bmtechx-*.archive.gz` in the bucket and ends with `RESTORE DRILL PASSED (all)`.

The manual steps below are the same thing done by hand.

## One-time setup on the server

1. Install the tools: `rclone` (1.60 or newer), MongoDB Database Tools (`mongodump`, `mongorestore`), `mongosh`, and `python3`.
2. In Backblaze, create a **private** bucket, then an application key that can access **only that bucket**.
3. Set the bucket's lifecycle rule to keep old file versions for a while (for example 30 days), so a bad sync can be undone in B2 too.
4. In RustFS, create the scratch bucket named in `RUSTFS_DRILL_BUCKET`.
5. Create the config file:
   ```sh
   sudo mkdir -p /etc/techx-backup
   sudo cp ops/backup/backup.env.example /etc/techx-backup/backup.env
   sudo chmod 600 /etc/techx-backup/backup.env
   sudo nano /etc/techx-backup/backup.env   # fill in keys and bucket names
   chmod +x ops/backup/*.sh
   ```
   The scripts read `$BACKUP_ENV`, else `/etc/techx-backup/backup.env`, else `ops/backup/backup.env` (git-ignored).

## First run

```sh
ops/backup/backup-media.sh --dry-run   # shows what would be copied; changes nothing
ops/backup/backup-media.sh
ops/backup/backup-db.sh
ops/backup/restore-drill.sh            # must end with "RESTORE DRILL PASSED (all)"
```

## Schedule (cron)

```cron
# m  h  dom mon dow  command
15  2  *   *   *    /opt/techx/ops/backup/backup-db.sh    >> /var/log/techx-backup.log 2>&1
45  2  *   *   *    /opt/techx/ops/backup/backup-media.sh >> /var/log/techx-backup.log 2>&1
30  4  1   *   *    /opt/techx/ops/backup/restore-drill.sh >> /var/log/techx-backup.log 2>&1
```

Change `/opt/techx` to wherever the repo is checked out on the server. The monthly drill is how you find out a backup is broken before you need it.

## What the drill checks

- **Media:** copies `media/current/` into the scratch bucket, then runs `rclone check --download`, which compares every restored file byte for byte with the backup. It also compares the restored files with the latest manifest: every file must be there with the same size, and the same MD5 where RustFS reported one.
- **Database:** restores the latest dump into the scratch database and compares document counts per collection with the counts saved at backup time. A count can be higher (leads written while the dump ran), but never lower. The scratch database is dropped afterwards; set `KEEP_DRILL_DB=1` to keep it for a look.

## Real restore (by hand)

Media, putting the backup back into the live bucket:

```sh
# Run in a subshell: lib.sh loads the config and rclone remotes and turns on `set -e`.
bash -c 'source ops/backup/lib.sh; rclone copy "b2:$B2_BUCKET/media/current" "rustfs:$RUSTFS_BUCKET" --dry-run'   # check first
bash -c 'source ops/backup/lib.sh; rclone copy "b2:$B2_BUCKET/media/current" "rustfs:$RUSTFS_BUCKET"'
```

Use `copy`, not `sync`, so nothing in the live bucket is deleted. A file deleted by mistake can also be found under `media/archive/`.

Database, from a chosen dump:

```sh
bash -c 'source ops/backup/lib.sh; rclone lsf "b2:$B2_BUCKET/db"'   # pick a dump
bash -c 'source ops/backup/lib.sh
  rclone cat "b2:$B2_BUCKET/db/bmtechx-<time>.archive.gz" \
    | mongorestore --uri="$MONGODB_URI" --archive --gzip --drop --nsInclude="bmtechx.*"'
```

`--drop` replaces the live collections. Take a fresh `backup-db.sh` first so you can go back.

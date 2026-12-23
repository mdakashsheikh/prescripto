#!/usr/bin/env bash
# Writes to a temporary name first, so a file with the final name is complete.
set -uo pipefail
dir=${BACKUP_DIR:-/backups}
while true; do
  file="$dir/prescripto-$(date -u +%Y-%m-%d-%H%M).dump"
  if pg_dump --format=custom --file="$file.partial" "${PGDATABASE:-prescripto}"; then
    mv "$file.partial" "$file"
    echo "Saved $file"
    # Only after a good backup, so failures never use up the old ones
    find "$dir" -name 'prescripto-*.dump' -mtime +14 -delete
  else
    rm -f "$file.partial"
    echo "Backup failed" >&2
  fi
  [ "${1:-}" = once ] && break
  sleep 86400
done

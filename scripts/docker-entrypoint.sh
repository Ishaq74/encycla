#!/bin/sh
set -eu

# Render mounts persistent disks over /app/data after the image is created.
# That mount hides the ownership prepared in the Dockerfile, so prepare the
# writable directories while the container is still root, then drop privileges.
mkdir -p /app/data/db /app/data/db/backups /app/data/image-cache
chown encycla:encycla /app/data /app/data/db /app/data/db/backups /app/data/image-cache

exec su-exec encycla:encycla "$@"

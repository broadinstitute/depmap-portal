#!/bin/bash
# NOTE: Called outside of breadbox/
if [ "$1" = "" ]; then 
  echo "requires tag name"
  exit 1
fi

IMAGE_TAG="$1"

if [ ! -e .git ] ; then
  echo "This command only works when  run from the root of the git checkout. Change directory before running this command"
  exit 1
fi

set -ex

# save the current sha to help track what we built this docker image from
git rev-parse HEAD > breadbox/git-sha

yarn --cwd frontend install

# Build Elara and the embeddable frontend in parallel (they write to separate
# output dirs). `wait <pid>` returns each build's exit status, so `set -e` still
# fails the script if either one fails.
yarn --cwd frontend "build:elara" & elara_pid=$!
yarn --cwd frontend "build:embed" & embed_pid=$!
wait $elara_pid
wait $embed_pid

# Build Docker image
docker build \
 breadbox \
 -t "$IMAGE_TAG" \

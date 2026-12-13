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

# Build everything Breadbox serves (Elara and the embeddable frontend) in
# parallel. They write to separate output dirs. Exits non-zero if either fails.
yarn --cwd frontend "build:breadbox"

# Build Docker image
docker build \
 breadbox \
 -t "$IMAGE_TAG" \

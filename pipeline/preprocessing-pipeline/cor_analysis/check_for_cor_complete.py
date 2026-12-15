import argparse
import json
import logging
import socket
import subprocess
import os
import getpass
from datetime import datetime

import google.cloud.storage
from pydantic import BaseModel

log = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(
        description=(
            "Skips command if the requested file path exists. Copies file to the local directory after the command (regardless of whether it was run or not)"
        )
    )
    parser.add_argument(
        "--no-run",
        action="store_true",
        help="Set to abort before running command (for testing)",
    )
    parser.add_argument(
        "--file",
        dest="files",
        action="append",
        help="Name of output files to look for/restore from cache",
    )
    parser.add_argument("command", nargs="*", help="Command to run if no cache entry")

    args = parser.parse_args()
    files = args.files
    assert files, "Missing --file"

    missing_files = [file for file in files if not _gcs_path_exists(file)]
    if len(missing_files) > 0:
        log.warning(f"Could not find {missing_files}. Proceeding to run {args.command}")
        assert not args.no_run, f"--no-run was set"
        subprocess.run(args.command, check=True)
    else:
        log.warning(f"Confirmed files exist: {files}")

    for file in files:
        _copy_from_gcs(file, os.path.basename(file))


def _parse_gcs_path(gs_path: str):
    """Parse gs://bucket/path into (bucket, blob_path)"""
    assert gs_path.startswith("gs://"), f"Expected gs:// path, got: {gs_path}"
    without_prefix = gs_path[len("gs://") :]
    bucket, _, blob_path = without_prefix.partition("/")
    return bucket, blob_path


def _copy_from_gcs(gs_path: str, local_dest_path: str):
    """Copies from gs_path (gs://bucket/path...) to local file named local_dest_path. Throws NotFound if gs_path does not exist."""
    bucket_name, blob_path = _parse_gcs_path(gs_path)
    client = google.cloud.storage.Client()
    bucket = client.bucket(bucket_name)
    blob = bucket.blob(blob_path)
    if not blob.exists():
        raise NotFound(gs_path)
    blob.download_to_filename(local_dest_path)


def _gcs_path_exists(gs_path: str) -> bool:
    """Returns True if gs_path (gs://bucket/path...) exists."""
    bucket_name, blob_path = _parse_gcs_path(gs_path)
    client = google.cloud.storage.Client()
    return client.bucket(bucket_name).blob(blob_path).exists()


if __name__ == "__main__":
    main()

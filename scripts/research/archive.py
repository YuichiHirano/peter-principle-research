"""Verify the frozen model-1.0 experiment against its committed source archive."""
import hashlib
import subprocess

ARCHIVE_COMMIT = '4d3a602764a213ae5e8edfcd4d734c9885bb4c27'


def verify_sources(root, manifest):
    for filename, expected in manifest['sourceHashes'].items():
        source = subprocess.check_output(['git', 'show', f'{ARCHIVE_COMMIT}:{filename}'], cwd=root)
        assert hashlib.sha256(source).hexdigest() == expected, filename

"""Restore the Actions signing secret for the lifetime of one release build."""

import base64
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile


def main():
    raw = os.environ.get("MEIDINOWORLD_SIGNING_JSON")
    if not raw:
        raise SystemExit("Missing GitHub Actions secret MEIDINOWORLD_SIGNING_JSON")
    try:
        secret = json.loads(raw)
        key = base64.b64decode(secret["keystore"], validate=True)
        password = secret["password"]
        fingerprint = secret["certificateSha256"].lower()
        assert key and password and re.fullmatch(r"[a-f0-9]{64}", fingerprint)
    except (ValueError, KeyError, TypeError, AttributeError, AssertionError):
        raise SystemExit("Invalid MEIDINOWORLD_SIGNING_JSON") from None

    with tempfile.TemporaryDirectory(prefix="meidinoworld-signing-") as tmp:
        path = Path(tmp, "release.p12")
        path.touch(mode=0o600)
        path.write_bytes(key)
        env = os.environ.copy()
        env.pop("MEIDINOWORLD_SIGNING_JSON", None)
        env.update(MEIDINO_KEYSTORE=str(path), MEIDINO_KEY_PASSWORD=password, MEIDINO_CERT_SHA256=fingerprint)
        subprocess.run(["bash", "scripts/build-android.sh", "release"], env=env, check=True)


if __name__ == "__main__":
    main()

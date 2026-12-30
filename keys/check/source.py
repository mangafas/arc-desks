import json
import os
import subprocess


def check(arc, page=None):
    """The board's own code, so a key and a screen never disagree."""
    if arc == "kit" and not page:
        raise SystemExit('kit check needs a page: {"page": "beds"}')
    run = subprocess.run([os.environ["ARC_NODE"], "--disable-warning=ExperimentalWarning", os.environ["ARC_KIT_TOOL"], "check", page or arc],
                         capture_output=True, text=True, timeout=25)
    if run.returncode:
        lines = run.stderr.strip().splitlines()
        raise SystemExit(next((line for line in lines if "Error" in line and ": " in line), "the kit's tool failed"))
    return json.loads(run.stdout)

import json
import os
import subprocess


def world(show=None, kind=None, of=None, key=None):
    how = json.dumps({"show": show, "kind": kind, "of": of, "key": key})
    run = subprocess.run([os.environ["ARC_NODE"], "--disable-warning=ExperimentalWarning", os.environ["ARC_KIT_TOOL"], "world", "", how],
                         capture_output=True, text=True, timeout=25)
    if run.returncode:
        lines = run.stderr.strip().splitlines()
        raise SystemExit(next((line for line in lines if "Error" in line and ": " in line), "the kit's tool failed"))
    return json.loads(run.stdout)

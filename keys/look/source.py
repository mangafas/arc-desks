import json
import os
import re
import subprocess


def look(page=None, narrow=None, dark=None, tall=None, press=None, tab=None):
    if os.environ.get("ARC_SERVED"):
        # The page asks the process that would be waiting for this answer.
        raise SystemExit("look is asked from a shell: ./arc ask kit look")
    if not page:
        raise SystemExit('look needs a page: {"page": "beds"}')
    how = json.dumps({"narrow": narrow, "dark": dark, "tall": tall, "press": press, "tab": tab})
    run = subprocess.run([os.environ["ARC_NODE"], "--disable-warning=ExperimentalWarning", os.environ["ARC_KIT_TOOL"], "look", page, how],
                         capture_output=True, text=True, timeout=28)
    if run.returncode:
        lines = run.stderr.strip().splitlines()
        # The message, not the line of code that Node prints above it.
        raise SystemExit(next((line for line in lines if re.match(r"\w*Error: ", line)), "the kit's tool failed"))
    return json.loads(run.stdout)

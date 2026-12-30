import json
import os
import subprocess


def illustrate(arc, view, **args):
    tool = os.path.join(os.path.dirname(os.environ["ARC_KIT_TOOL"]), "illustrate.ts")
    run = subprocess.run([os.environ["ARC_NODE"], tool, arc, view],
                         input=json.dumps({k: v for k, v in args.items() if v is not None}),
                         capture_output=True, text=True, timeout=20)
    if run.returncode:
        raise ValueError(next((line for line in run.stderr.splitlines() if line.startswith("Error: ")), "unknown view"))
    return json.loads(run.stdout)

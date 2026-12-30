import os
import sqlite3
from datetime import datetime


def workAsks(run=None):
    if not os.path.exists("work.sqlite3"):
        return []
    found = sqlite3.connect("work.sqlite3", timeout=5).execute(
        "select receipt, session from runs where id = ? or ? is null order by at desc", [run, run]).fetchone()
    if not found:
        return []
    receipt, session = found
    links = sqlite3.connect("links.sqlite3", timeout=5)
    during = lambda of: [row[0] for row in links.execute("""select "from" from links where "to" = ? and kind = 'during'""", [of])]
    # A one-off run's conversation happens during its own receipt.
    sessions = [session] if session else during(receipt)
    asked = [(one, None) for of in sessions for one in during(of) if one.startswith("receipt.")]
    # What a key asked in turn stands under it.
    for one, _ in asked:
        asked += [(inner, one) for inner in during(one) if inner.startswith("receipt.")]
    receipts = sqlite3.connect("receipts.sqlite3", timeout=5)
    out = []
    for one, parent in asked[:500]:
        row = receipts.execute("select arc, key, type, args, status, error, ms, at from receipts where id = ?", [one]).fetchone()
        if not row:
            continue
        arc, key, kind, args, status, error, ms, at = row
        end = datetime.fromisoformat(at.replace("Z", "+00:00")).timestamp()
        out.append({"id": one, "parent": parent, "title": f"{arc} · {key}", "kind": kind or "ask", "from": end - (ms or 0) / 1000,
                    "to": end, "state": status, "input": args, **({"note": error} if error else {})})
    first = min((step["from"] for step in out), default=0)
    for step in out:
        step["from"], step["to"] = round(step["from"] - first, 3), round(step["to"] - first, 3)
    have = {step["id"] for step in out}
    for step in out:
        if step["parent"] not in have:
            del step["parent"]
    return sorted(out, key=lambda step: (step["from"], step["id"]))

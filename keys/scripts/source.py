import json
import os
import sqlite3


def scripts(name=None):
    if not os.path.exists("scripts.sqlite3"):
        return []
    db = sqlite3.connect("file:scripts.sqlite3?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    decided = {}
    if db.execute("select 1 from sqlite_master where name='decisions'").fetchone():
        for row in db.execute("select * from decisions order by n"):
            decided.setdefault(row["name"], []).append(row)
    out = []
    # The newest of each.
    for draft in db.execute("""select * from drafts d where revision=(select max(revision) from drafts where name=d.name)
            and (?1 is null or name=?1) order by at desc""", (name,)):
        said = decided.get(draft["name"], [])
        last = said[-1] if said else None
        standing = next((s for s in reversed(said) if s["say"] in ("approve", "off")), None)
        on = standing["revision"] if standing and standing["say"] == "approve" else None
        waiting = not any(s["revision"] == draft["revision"] for s in said)
        row = {"id": draft["name"], "name": draft["name"], "meaning": draft["meaning"], "revision": draft["revision"],
               "args": json.loads(draft["args"]), "by": draft["by_name"], "at": draft["at"], "on": on,
               "state": "waiting" if waiting else "on" if on else "off" if last["say"] == "off" else "declined",
               "decidedBy": last["by_name"] if last else None, "decidedAt": last["at"] if last else None}
        if name is not None:
            row["source"] = draft["source"]
            running = db.execute("select source from drafts where name=? and revision=?", (draft["name"], on)).fetchone()
            row["running"] = running["source"] if running else None
        out.append(row)
    return out

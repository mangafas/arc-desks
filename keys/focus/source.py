import json
import os
import sqlite3


def focus(id):
    if not os.path.exists("desks.sqlite3"):
        raise ValueError("Unknown desk")
    db = sqlite3.connect("file:desks.sqlite3?mode=ro", uri=True)
    db.execute("begin")
    head = db.execute("select max(revision) from revisions where id=?", (id,)).fetchone()[0]
    if not head:
        raise ValueError("Unknown desk")
    row = None
    if db.execute("select 1 from sqlite_master where type='table' and name='focus'").fetchone():
        row = db.execute("select state from focus where id=? and revision=?", (id, head)).fetchone()
    return {"id": id, "revision": head, "focus": json.loads(row[0]) if row else None}

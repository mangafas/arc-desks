import json
import sqlite3
from datetime import datetime, timezone


def saveDesk(arc, **draft):
    checked = ask("kit", "desks", {"draft": draft})
    if checked["problems"]:
        raise ValueError(" · ".join(checked["problems"][:5]))
    revision = checked["base"] + 1
    db = sqlite3.connect("desks.sqlite3", timeout=5)
    with db:
        db.execute("""create table if not exists revisions(
            id text, revision integer, name text, at text, pages text, primary key(id, revision))""")
        try:
            db.execute("insert into revisions values (?, ?, ?, ?, ?)",
                       (checked["id"], revision, checked["name"], datetime.now(timezone.utc).isoformat(),
                        json.dumps(checked["pages"], allow_nan=False)))
        except sqlite3.IntegrityError:
            raise ValueError("Desk changed. Reopen it before saving")
    return {"id": checked["id"], "revision": revision, "name": checked["name"]}

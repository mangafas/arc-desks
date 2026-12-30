import json
import sqlite3
from datetime import datetime, timezone


def saveSetup(page, name, values=None, by="Local", who="local"):
    if not isinstance(page, str) or not page or len(page) > 200:
        raise ValueError("Say which page it is for")
    name = name.strip() if isinstance(name, str) else ""
    if not name or len(name) > 40:
        raise ValueError("Use a name of up to 40 characters")
    if values is not None and not isinstance(values, dict):
        raise ValueError("Expected values by the name of a setting")
    held = json.dumps(values, allow_nan=False)
    if len(held) > 16000:
        raise ValueError("Too much for one setup")
    db = sqlite3.connect("setups.sqlite3", timeout=5)
    with db:
        db.execute("create table if not exists setups(page text, name text, held text, by_name text, who text, at text, primary key(page, name))")
        if values is None:
            gone = db.execute("delete from setups where page = ? and name = ? and who = ?", (page, name, who)).rowcount
            if not gone:
                raise ValueError("Only who saved a setup takes it away")
        else:
            other = db.execute("select by_name from setups where page = ? and name = ? and who <> ?", (page, name, who)).fetchone()
            if other:
                raise ValueError(f"{name} is {other[0]}'s. Use another name")
            db.execute("insert or replace into setups values (?,?,?,?,?,?)",
                       (page, name, held, by, who, datetime.now(timezone.utc).isoformat()))
    rows = db.execute("select name, held, by_name, who, at from setups where page = ? order by at desc, name", (page,))
    return [{"id": n, "name": n, "values": json.loads(h), "by": b, "who": w, "at": at} for n, h, b, w, at in rows]

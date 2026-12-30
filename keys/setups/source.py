import json
import os
import sqlite3


def setups(page):
    if not os.path.exists("setups.sqlite3"):
        return []
    db = sqlite3.connect("file:setups.sqlite3?mode=ro", uri=True)
    rows = db.execute("select name, held, by_name, who, at from setups where page = ? order by at desc, name", (page,))
    return [{"id": name, "name": name, "values": json.loads(held), "by": by, "who": who, "at": at}
            for name, held, by, who, at in rows]

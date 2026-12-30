import os
import sqlite3


def workReplies(about=None):
    if not os.path.exists("work.sqlite3"):
        return []
    db = sqlite3.connect("work.sqlite3", timeout=5)
    db.row_factory = sqlite3.Row
    where, values = (" where about = ?", [about]) if about is not None else ("", [])
    return [dict(row) for row in db.execute(f"select * from replies{where} order by at desc, id limit 500", values)]

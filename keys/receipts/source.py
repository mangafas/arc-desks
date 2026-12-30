import sqlite3


def receipts(query=""):
    db = sqlite3.connect("file:receipts.sqlite3?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    rows = db.execute("""select id, arc, key, at from receipts
        where status in ('ok','empty') and key not in ('focus','receipts','present')
        and (key != 'desks' or json_type(args,'$.draft') = 'object')
        and instr(lower(arc || ' ' || key || ' ' || id), lower(?))
        order by rowid desc limit 20""", (query,))
    return [dict(row) for row in rows]

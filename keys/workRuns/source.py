import os
import sqlite3


def workRuns(run=None, about=None, kind=None, state=None):
    if not os.path.exists("work.sqlite3"):
        return []
    db = sqlite3.connect("work.sqlite3", timeout=5)
    db.row_factory = sqlite3.Row
    wanted = {"id": run, "about": about, "kind": kind, "state": state}
    named = [(column, value) for column, value in wanted.items() if value is not None]
    where = " where " + " and ".join(f"{column} = ?" for column, _ in named) if named else ""
    if run is not None and len(named) > 1:
        # A run that was open before something else was chosen: what was chosen counts, not the run.
        if not db.execute(f"select 1 from runs{where}", [value for _, value in named]).fetchone():
            return workRuns(None, about, kind, state)
    rows = db.execute(f"select * from runs{where} order by at desc, id limit 500", [value for _, value in named])
    return [dict(row) for row in rows]

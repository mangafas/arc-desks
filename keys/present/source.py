import json
import sqlite3
from datetime import datetime, timezone


def present(id, revision, page, by="Local", who="local", tab=None, held=None, called=None, note="", receipt=None):
    if type(page) is not int or page < 0 or type(revision) is not int:
        raise ValueError("Choose a page and revision")
    if not isinstance(note, str) or len(note) > 1000:
        raise ValueError("Use a note of up to 1000 characters")
    if held is not None and not isinstance(held, dict):
        raise ValueError("Expected selections by name")
    if called is not None and (not isinstance(called, dict) or any(not isinstance(v, str) for v in called.values())):
        raise ValueError("Expected selection labels by name")
    proposal = False
    if receipt is not None:
        evidence = sqlite3.connect("file:receipts.sqlite3?mode=ro", uri=True)
        row = evidence.execute("""select arc, key, case when key='desks' then value end from receipts
            where id=? and status in ('ok','empty')""", (receipt,)).fetchone()
        if not row:
            raise ValueError("Unknown receipt")
        if row[:2] == ("kit", "desks") and row[2]:
            draft = json.loads(row[2])
            proposal = (isinstance(draft, dict) and draft.get("id") == id
                        and draft.get("base") == revision and draft.get("problems") == [])
    state = dict(page=page, tab=tab, held=held or {}, called=called or {}, by=by, who=who,
                 note=note, receipt=receipt, at=datetime.now(timezone.utc).isoformat())
    encoded = json.dumps(state, allow_nan=False)
    if len(encoded) > 32000:
        raise ValueError("Selection too large")
    db = sqlite3.connect("file:desks.sqlite3?mode=rw", uri=True)
    with db:
        db.execute("begin immediate")
        current = db.execute("select revision,pages from revisions where id=? order by revision desc limit 1", (id,)).fetchone()
        if not current or current[0] != revision:
            raise ValueError("Refresh the desk before presenting")
        pages = json.loads(current[1])
        # An editor can review the first proposed page on an empty desk.
        if not pages and proposal:
            pages = [{}]
        if page >= len(pages) or (tab is not None and tab not in [t["id"] for t in pages[page].get("tabs", [])]):
            raise ValueError("Unknown page or tab")
        selected = pages[page]
        allowed = set(selected.get("takes", []))
        for part in [selected, *selected.get("tabs", [])]:
            for tile in part.get("tiles", []):
                allowed.update(tile.get("sets", {}))
        if not set(held or {}).issubset(allowed):
            raise ValueError("Unknown selection on this page")
        if not set(called or {}).issubset(held or {}):
            raise ValueError("Label only selected values")
        db.execute("create table if not exists focus(id text primary key, revision integer, state text)")
        db.execute("insert or replace into focus values (?,?,?)", (id, revision, encoded))
    return {"id": id, "revision": revision, "focus": state}

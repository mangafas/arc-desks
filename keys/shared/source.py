import json
import sqlite3


def shared(arc, item, version, slot, **inputs):
    if type(version) is not int or not isinstance(item, str) or not isinstance(slot, str):
        raise ValueError("Choose a library item, version and slot")
    try:
        db = sqlite3.connect("file:library.sqlite3?mode=ro", uri=True)
        row = db.execute("""select bindings from releases where item=? and version=? and withdrawn=0""",
                         (item, version)).fetchone()
        db.close()
    except sqlite3.OperationalError:
        row = None
    binding = json.loads(row[0]).get(slot) if row else None
    if not binding:
        raise ValueError(f"{item} v{version}: shared source unavailable")
    source, allowed = binding["source"], binding["inputs"]
    args = dict(source.get("args", {}))
    if not inputs.keys() <= allowed.keys():
        raise ValueError("Unknown shared input")
    for name, field in allowed.items():
        args[field] = inputs.get(name)
    return ask(source["arc"], source["key"], args)

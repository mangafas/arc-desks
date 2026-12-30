import json
import os
import re
import sqlite3
from datetime import datetime, timezone


def choose(rows, index):
    if type(index) is not int or not 0 <= index < len(rows):
        raise ValueError("Choose an existing page or tile")
    return rows[index]


def sections(page):
    return [page, *page.get("tabs", [])]


def selection(pages, page, tile):
    if page is None:
        if tile is not None or not pages:
            raise ValueError("Choose a page to publish")
        return "template", pages
    selected = choose(pages, page)
    if tile is None:
        return "pattern", [selected]
    single = choose([t for part in sections(selected) for t in part.get("tiles", [])], tile)
    if "ask" not in single:
        raise ValueError("Choose a tile with a live data source")
    for field in ("area", "opens", "opensPage"):
        single.pop(field, None)
    # Without its parent controls a standalone tile starts with empty inputs.
    return "tile", [{"title": single["title"], "tiles": [single]}]


def bind(pages, kind, item, version, inline):
    bindings = {}
    known = {}
    with open(os.path.join(os.path.dirname(os.environ["ARC_KIT_TOOL"]), "home.json")) as file:
        internal = set(json.load(file)["keys"]) - {"illustrate"}
    for index, page in enumerate(pages):
        page["origin"] = dict(item=item, version=version, page=index)
        for part in sections(page):
            for tile in part.get("tiles", []):
                if "data" in tile:
                    if inline is not True:
                        raise ValueError("Review inline data before sharing it with the world")
                    continue
                source = tile["ask"]
                subject, key = source["arc"], source["key"]
                if key in internal or subject.startswith(("receipt.", "session.")):
                    raise ValueError(f"{tile['title']}: choose a direct world data key")
                if subject not in known:
                    info = ask("home", "find", {"view": "arc", "id": subject})
                    known[subject] = {k["key"] for k in info["keys"] if k["type"] in ("sqlite", "code", "markdown")}
                if key not in known[subject]:
                    raise ValueError(f"{tile['title']}: unavailable world data key")
                # Use names, not positions. Moving a tile must never silently redirect a calculation.
                slot = "tile" if kind == "tile" else json.dumps(
                    [page["title"] if kind == "template" else "", part.get("id"), tile["title"]], ensure_ascii=False)
                if slot in bindings:
                    raise ValueError(f"Give {tile['title']} a unique title in its section")
                inputs = {}
                bindings[slot] = dict(source=source, inputs=inputs)
                args = dict(item=item, version=version, slot=slot)
                for name, value in source.get("args", {}).items():
                    if isinstance(value, str) and re.fullmatch(r"\$\w+", value, re.ASCII):
                        inputs["input." + name] = name
                        args["input." + name] = None if kind == "tile" else value
                tile["ask"] = dict(arc="kit", key="shared", args=args)
    return bindings


def publishDesk(id, item, base, revision=None, page=None, tile=None, inline=False, withdraw=False, by="Local"):
    if not isinstance(item, str) or not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", item):
        raise ValueError("Use a library name starting with a letter, then lowercase letters, digits or dashes")
    if type(base) is not int or base < 0 or type(withdraw) is not bool:
        raise ValueError("Choose the current library version as base, or 0 for a new item")
    scope = os.path.relpath(os.environ["ARC_DATA_DIR"])
    if not withdraw:
        desk = ask("kit", "desks", {"id": id})
        if type(revision) is not int or revision != desk["revision"]:
            raise ValueError("Refresh the saved desk before publishing")
        kind, pages = selection(desk["pages"], page, tile)
        bindings = bind(pages, kind, item, revision, inline)
    db = sqlite3.connect("library.sqlite3", timeout=5)
    with db:
        db.execute("begin immediate")
        db.execute("""create table if not exists releases(
            item text, version integer, scope text, desk text, kind text, publisher text, at text,
            pages text, bindings text, withdrawn integer default 0, primary key(item, version))""")
        head = db.execute("""select scope,desk,version,kind,withdrawn from releases
            where item=? order by version desc limit 1""", (item,)).fetchone()
        if head and (head[:2] != (scope, id) or head[4]):
            raise ValueError("That library name is unavailable")
        if base != (head[2] if head else 0):
            raise ValueError("Refresh the library before publishing")
        if withdraw:
            if not head:
                raise ValueError("Unknown library item")
            db.execute("update releases set withdrawn=1 where item=?", (item,))
            return dict(item=item, withdrawn=True)
        if revision <= base or (head and head[3] != kind):
            raise ValueError("Publish a newer revision of the same kind, or choose another name")
        db.execute("""insert into releases(item,version,scope,desk,kind,publisher,at,pages,bindings)
            values(?,?,?,?,?,?,?,?,?)""", (item, revision, scope, id, kind, by, datetime.now(timezone.utc).isoformat(),
                                         json.dumps(pages), json.dumps(bindings)))
    return dict(item=item, version=revision, kind=kind)

import json
import os
import sqlite3


def tiles(page):
    for part in [page, *page.get("tabs", [])]:
        yield from part.get("tiles", [])


def link(tile):
    source = tile.get("ask", {})
    if (source.get("arc"), source.get("key")) == ("kit", "shared"):
        return source.get("args", {})


def dependencies(pages, latest):
    used = {}
    for page in pages:
        for ref in [page.get("origin"), *(link(t) for t in tiles(page))]:
            if ref:
                item, version = ref["item"], ref["version"]
                used[item, version] = dict(item=item, version=version, latest=latest.get(item))
    return list(used.values())


def release(db, item, version):
    if not isinstance(item, str) or type(version) is not int or version <= 0:
        raise ValueError("Choose a library item and positive version")
    row = db.execute("""select pages from releases where item=? and version=? and withdrawn=0""",
                     (item, version)).fetchone() if db else None
    if not row:
        raise ValueError(f"{item} v{version}: unavailable")
    return json.loads(row[0])


def upgrade(db, pages, item, version, target):
    slots = {ref["slot"]: ref for page in target for t in tiles(page) if (ref := link(t))}
    previous = {}
    for i, page in enumerate(pages):
        origin = page.get("origin", {})
        if origin.get("item") == item and origin["version"] != version:
            old = origin["version"]
            if old not in previous:
                previous[old] = release(db, item, old)
            index = origin["page"]
            before = previous[old]
            if index >= len(before):
                raise ValueError("Unknown original page")
            # Replace an untouched design. On an edited page keep the layout and upgrade only live bindings.
            if page == before[index]:
                matches = [p for p in target if p["title"] == page["title"]]
                if len(before) == len(target) == 1:
                    matches = target
                if len(matches) != 1:
                    raise ValueError(f"{page['title']}: page changed. Import the new design separately")
                pages[i] = matches[0]
                continue
            page.pop("origin")
        for tile in tiles(page):
            ref = link(tile)
            if not ref or ref["item"] != item or ref["version"] == version:
                continue
            replacement = slots.get(ref["slot"])
            if not replacement or ref.keys() != replacement.keys():
                raise ValueError(f"{tile['title']}: binding changed. Reconnect this tile before upgrading")
            ref["version"] = version
    return pages


def library(id=None, pages=None, item=None, version=None):
    db = None
    if os.path.exists("library.sqlite3"):
        db = sqlite3.connect("file:library.sqlite3?mode=ro", uri=True)
        db.execute("begin")
        if not db.execute("select 1 from sqlite_master where type='table' and name='releases'").fetchone():
            db = None
    if item is not None or version is not None:
        target = release(db, item, version)
        return {"pages": target if pages is None else upgrade(db, pages, item, version, target)}
    scope = os.path.relpath(os.environ["ARC_DATA_DIR"])
    rows = db.execute("""select item,max(version),kind,publisher,at,scope,desk
        from releases where withdrawn=0 group by item order by item""") if db else []
    items = [dict(item=name, version=v, kind=kind, by=by, at=at, owned=(scope, id) == (owner, desk))
             for name, v, kind, by, at, owner, desk in rows]
    return {"items": items, "dependencies": dependencies(pages or [], {r["item"]: r["version"] for r in items})}

import json
import os
import re
import sqlite3
import subprocess


def read(db, id, revision=None):
    if not isinstance(id, str) or not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", id):
        raise ValueError("Use a desk id of up to 64 lowercase letters, digits or dashes, starting with a letter")
    if revision is not None and (type(revision) is not int or revision < 1):
        raise ValueError("Choose a positive revision number")
    if db is None:
        return None
    row = db.execute("""select id, name, revision, at, pages from revisions
        where id = ? and (? is null or revision = ?) order by revision desc limit 1""",
        (id, revision, revision)).fetchone()
    if row:
        return {**dict(row), "pages": json.loads(row["pages"])}


def preview(db, id, base, name=None, pages=None, template=None, restore=None):
    current = read(db, id)
    head = current["revision"] if current else 0
    if type(base) is not int or base != head:
        raise ValueError(f"Desk {id} is at revision {head}. Reopen it before saving")
    if sum(x is not None for x in (pages, template, restore)) > 1:
        raise ValueError("Choose one of pages, template or restore")
    if restore is not None:
        old = read(db, id, restore)
        if not old:
            raise ValueError("Unknown desk revision")
        pages, name = old["pages"], old["name"]
    if template is not None:
        if isinstance(template, dict) and set(template) == {"item", "version"}:
            pages = ask("kit", "library", template)["pages"]
        elif isinstance(template, str) and re.fullmatch(r"kit\.template\.[\w-]+", template):
            pages = [ask(template, "example")]
        else:
            raise ValueError("Choose an installed template or a library item and version")
    if pages is None:
        pages = current["pages"] if current else []
    if name is None and current:
        name = current["name"]
    if not isinstance(name, str) or not 0 < len(name.strip()) <= 120:
        raise ValueError("Give the desk a name of up to 120 characters")
    if not isinstance(pages, list):
        raise ValueError("Expected a list of pages")
    if db:
        db.close()  # Never hold a read lock while asking live keys.
    run = subprocess.run([os.environ["ARC_NODE"], os.environ["ARC_KIT_TOOL"], "validate"],
                         input=json.dumps(pages), capture_output=True, text=True, timeout=26)
    if run.returncode:
        raise ValueError(next((line for line in run.stderr.splitlines() if "Error: " in line), "Desk check failed"))
    return {"id": id, "base": base, "name": name.strip(), "pages": pages, "problems": json.loads(run.stdout)}


def desks(id=None, revision=None, page=None, draft=None):
    db = None
    if os.path.exists("desks.sqlite3"):
        db = sqlite3.connect("file:desks.sqlite3?mode=ro", uri=True)
        db.row_factory = sqlite3.Row
        # A reader can arrive between the first writer opening the file and creating the table.
        db.execute("begin")
        if not db.execute("select 1 from sqlite_master where type='table' and name='revisions'").fetchone():
            db.close()
            db = None
    if draft is not None:
        return preview(db, **draft)
    if id is None:
        choices = ask("kit", "choose")
        designs = {c["use"]: c["name"] for c in choices if c["kind"] in ("template", "pattern")}
        rows = db.execute("""select id, name, max(revision) as revision, at from revisions
            group by id order by at desc, id""") if db else []
        return {"desks": [dict(row) for row in rows], "designs": designs}
    result = read(db, id, revision)
    if not result:
        raise ValueError("Unknown desk or revision")
    if page is not None:
        if type(page) is not int or not 0 <= page < len(result["pages"]):
            raise ValueError("Unknown desk page")
        return result["pages"][page]
    history = db.execute("select name, revision, at from revisions where id = ? order by revision desc", (id,))
    return {**result, "history": [dict(row) for row in history]}

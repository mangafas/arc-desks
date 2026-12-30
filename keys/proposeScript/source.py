import ast
import json
import os
import re
import sqlite3
import unicodedata
from datetime import datetime, timezone


def required(source):
    """The args the script can't do without. It is parsed here, never run."""
    try:
        functions = [n for n in ast.parse(source).body if isinstance(n, ast.FunctionDef)]
    except SyntaxError as error:
        raise ValueError(f"line {error.lineno}: {error.msg}")
    if not functions:
        raise ValueError("Define a function. The last one in the script is called")
    args = functions[-1].args
    named = [a.arg for a in args.posonlyargs + args.args]
    return named[:len(named) - len(args.defaults)] + [
        a.arg for a, default in zip(args.kwonlyargs, args.kw_defaults) if default is None]


def proposeScript(name, meaning, source, args=None, who="local", by="Local"):
    args = {} if args is None else args
    if not isinstance(name, str) or not re.fullmatch(r"[a-z][A-Za-z0-9]{2,39}", name):
        raise ValueError("Name it with 3 to 40 letters and digits, starting with a small letter, such as rainByMonth")
    if not isinstance(meaning, str) or not 1 <= len(meaning.strip()) <= 500:
        raise ValueError("Say in up to 500 characters what it answers, with its units and args")
    if not isinstance(source, str) or not 1 <= len(source.strip()) <= 60000:
        raise ValueError("Give the whole script as source, up to 60,000 characters")
    if not isinstance(args, dict) or len(json.dumps(args)) > 4000:
        raise ValueError("args is one example of what it is asked with, by name")
    # What a reader approves has to be what runs, so nothing in it may be out of sight.
    for text in (source, meaning, json.dumps(args, ensure_ascii=False)):
        for sign in text:
            if sign not in "\n\t" and unicodedata.category(sign) in ("Cc", "Cf", "Co", "Cs", "Zl", "Zp"):
                raise ValueError(f"Take out the character U+{ord(sign):04X}: a reader can't see it")
    missing = [a for a in required(source) if a != "arc" and a not in args]
    if missing:
        raise ValueError(f"Give an example of {', '.join(missing)} in args, or a default in the script")
    db = sqlite3.connect("scripts.sqlite3", timeout=5)
    with db:
        db.execute("begin immediate")
        db.execute("""create table if not exists drafts(name text, revision integer, meaning text, source text,
            args text, who text, by_name text, at text, primary key(name, revision))""")
        last = db.execute("""select revision, meaning, source, args from drafts
            where name=? order by revision desc limit 1""", (name,)).fetchone()
        if not last and os.path.exists(os.path.join(os.environ["ARC_DATA_DIR"], "keys", name)):
            raise ValueError(f"There is a key called {name} already. Choose another name")
        draft = (meaning.strip(), source, json.dumps(args, sort_keys=True, allow_nan=False))
        revision = last[0] if last and last[1:] == draft else (last[0] if last else 0) + 1
        if not last or revision != last[0]:
            db.execute("insert into drafts values (?,?,?,?,?,?,?,?)",
                       (name, revision, *draft, who, by, datetime.now(timezone.utc).isoformat()))
    return {"name": name, "revision": revision, "review": "/-/kit.scripts/example?app=arc.roam.world",
            "next": "A person has to read and approve it on the review page. Tell them it is there. "
                    "You are told what they decide."}

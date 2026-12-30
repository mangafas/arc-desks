import glob
import re


def choose(kind=None, query=None):
    """One index, read from the same guides a person sees."""
    out = []
    for path in sorted(glob.glob("kit.*.md")):
        arc = path[:-3]
        family = arc.split(".")[1] if arc.count(".") == 2 else "component"
        if kind and family != kind:
            continue
        with open(path, encoding="utf-8") as file:
            text = file.read()
        if query and query.casefold() not in (arc + " " + text).casefold():
            continue
        parts = dict(re.findall(r"^## (Answers|Not for)\n+((?:- .*\n?)+)", text, re.M))
        lines = lambda name: re.findall(r"^- (.*)$", parts.get(name, ""), re.M)
        for question in lines("Answers"):
            out.append({"question": question, "use": arc, "not": "; ".join(lines("Not for")),
                        "kind": family, "name": text.splitlines()[0].lstrip("# ")})
    return out

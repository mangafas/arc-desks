import json


def catalogue(of=None, show=None):
    choices = ask("kit", "choose")
    entries = {}
    for row in choices:
        entry = entries.setdefault(row["use"], {"id": row["use"], "name": row["name"],
                                                "kind": row["kind"].capitalize(), "questions": []})
        entry["questions"].append(row["question"])

    if not of and not show:
        rows = sorted(entries.values(), key=lambda r: (["Template", "Pattern", "Component"].index(r["kind"]), r["name"]))
        for row in rows:
            row["questions"] = " ".join(row["questions"])
        return {
            "title": "The kit", "full": True,
            "layout": {"columns": "minmax(320px, 2fr) 3fr", "rows": "1fr", "areas": ["index entry"]},
            "tiles": [
                {"title": "The kit", "component": "grid", "area": "index", "data": rows,
                 "options": {"toolbar": True, "groups": ["kind"], "columns": [
                     {"id": "name", "label": "Name"}, {"id": "kind", "label": "Kind"},
                     {"id": "questions", "label": "Answers"}]},
                 "sets": {"entry": "id"}},
                {"title": "Selection", "component": "part", "area": "entry", "bare": True,
                 "ask": {"arc": "kit", "key": "catalogue", "args": {"show": "entry", "of": "$entry"}}}
            ]}
    if not of:
        of = next(row["use"] for row in choices if row["kind"] == "template")
    if of not in entries:
        raise ValueError("Choose an id from kit choose")
    entry = entries[of]
    page = ask(of, "example")
    guide = ask(of, "kitGuide")
    schema = ask(of, "shape")
    return {"title": entry["name"], "tiles": [
        {"title": "Open " + entry["name"], "component": "part", "wide": True, "opensPage": of + "/example",
         "note": page.get("note", entry["kind"]), "options": {"inspect": True}, "data": page},
        {"title": of + " · Guide", "component": "text", "wide": True, "data": guide},
        {"title": "Data and options" if "options" in schema else "Page format",
         "component": "text", "wide": True, "data": "```json\n" + json.dumps(schema, indent=2, ensure_ascii=False) + "\n```"}
    ]}

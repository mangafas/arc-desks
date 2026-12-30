import sys

sys.path.insert(0, "../desk/lib")
from bank import *

LINKS = {"company": ("company", "company"), "loan": ("loan", "loan"), "hedge": ("hedge", "hedge"), "sale": ("sale", "sale"), "pool": ("pool", "pool"), "decision": ("decision", "decision"),
         "trade_order": ("trade_order", "trade_order"), "src": ("source_file", "src"), "filing": ("filing", "filing"), "sweep": ("sweep", "sweep"), "model": ("model_change", "model"),
         "by": ("person", "person"), "asked_by": ("person", "person"), "owner": ("person", "person"), "set_by": ("person", "person"), "signed_by": ("person", "person"), "break": ("system_break", "break")}
# Nobody on the team has said who may read the names of people. Until they do, the column stays and its values do not.
RESTRICTED = {("person", "name")}


def quoted(name):
    return '"' + name.replace('"', '""') + '"'


def mark(what):
    if what.startswith("invented") or "invented" in what.split(",")[-1]:
        return "invented"
    return "real" if what == "real" else "made"


def about():
    groups = {}
    for line in ask("cpgData", "cpgDataGuide", {}).splitlines():
        parts = [part.strip() for part in line.strip("|").split("|")]
        if len(parts) == 3 and parts[1].startswith("`cpgData."):
            groups[parts[1].strip("`")] = parts[0]
    means = {(x["table_name"], x["column_name"]): x["meaning"] for x in q("select * from about_column")}
    found = []
    for x in q("select * from about_table"):
        columns = []
        kinds = q(f"pragma table_info({quoted(x['name'])})")
        for c in kinds:
            name = c["name"]
            number = (c["type"] or "").lower() in ("real", "int", "integer") and name not in LINKS and name not in ("id", "restricted", "secured", "used", "picked", "passes", "taken")
            unit = "$m" if name.endswith("_m") else "bp" if name.endswith("_bp") else "%" if name.endswith("_pct") else None
            label = sentence((name.rsplit("_", 1)[0] if unit else name).replace("_", " "))
            columns.append({"id": name, "label": label, **({"help": means[(x["name"], name)]} if means.get((x["name"], name)) else {}), **({"kind": "number"} if number else {}), **({"unit": unit} if unit and number else {}),
                            **({"restricted": True} if (x["name"], name) in RESTRICTED else {})})
        names = [c["id"] for c in columns]
        dated = next((n for n in ("day", "known_on", "at", "sent_at", "placed_at", "asked_at", "booked_on", "about_on", "agreed_on", "bought_on", "month_end", "round_on", "filed_on") if n in names), None)
        primary = [c["name"] for c in kinds if c["pk"]]
        found.append({"id": x["name"], "label": sentence(x["name"].replace("_", " ")), "group": groups.get(x["dataset"], x["dataset"]), "dataset": x["dataset"], "mark": mark(x["what"]), "help": sentence(x["one_row_is"]), "columns": columns,
                      **({"sort": {"column": dated, "desc": True}} if dated else {}),
                      "links": [{"column": n, "table": LINKS[n][0], "to": LINKS[n][1]} for n in names if n in LINKS and not (LINKS[n][0] == x["name"] and (LINKS[n][1] == n)) and n not in (primary if len(primary) == 1 else [])]})
    return found


def deskTables(rows=None):
    count = lambda name: DB.execute(f"select count(*) from {quoted(name)}").fetchone()[0]
    if rows is None:
        return [{**table, "rows": count(table["id"])} for table in about()]
    names = {x["name"] for x in q("select name from about_table")}
    if rows["table"] not in names:
        raise ValueError(f"no table {rows['table']}")
    table = rows["table"]
    open_columns = [c["name"] for c in q(f"pragma table_info({quoted(table)})") if (table, c["name"]) not in RESTRICTED]

    def column(name):
        if name not in open_columns:
            raise ValueError(f"{table} has no column {name} to ask about")
        return quoted(name)

    tests, values = ["1"], []
    for test in rows.get("where") or []:
        name = column(test["column"])
        for word, sql in (("is", f"{name} is ?"), ("from", f"{name} >= ?"), ("to", f"{name} <= ?"), ("has", f"instr(lower({name}), lower(?)) > 0")):
            if word in test:
                tests.append(sql)
                values.append(test[word])
    found = f"from {quoted(table)} where {' and '.join(tests)}"
    get = lambda sql, more=(): DB.execute(sql, [*values, *more]).fetchall()
    total = get(f"select count(*) {found}")[0][0]
    page = [min(int(rows.get("limit") or 100), 5000), int(rows.get("offset") or 0)]
    if rows.get("group"):
        by = column(rows["group"])
        groups = get(f"select {by} as value, count(*) as rows {found} group by 1 order by 2 desc, 1 limit ? offset ?", page)
        of = get(f"select count(*) from (select 1 {found} group by {by})")[0][0]
        return {"total": total, "groups": [dict(group) for group in groups], "of": of}
    sort = rows.get("sort")
    order = f"{column(sort['column'])} {'desc' if sort.get('desc') else 'asc'} nulls last, 1" if sort else "1"
    return {"total": total, "rows": [dict(row) for row in get(f"select {', '.join(map(quoted, open_columns))} {found} order by {order} limit ? offset ?", page)]}

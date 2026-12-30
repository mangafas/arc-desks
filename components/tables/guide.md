# tables

The data itself: every table there is, the rows of one with a filter over each column, and all about the row that is chosen.

## Answers

- Where is the row behind this number?
- What tables are there, and what is in them?
- Which rows in other tables belong to this one?

## Not for

- one list a reader comes back to (grid)
- changing data: it only reads

## Use it well

- **The answer is the list of tables**: `id` as in the database, `label` as people say it, `rows`, and `columns` with the
  ones that matter first. As many as fit are shown, the rest are under **Columns**.
- `group` is the heading a table stands under. `mark` with `options.marks` puts a coloured square beside it: give the
  same marks in the same order on every tile of the desk.
- `links` says where a value is found in another table: `{ "column": "company", "table": "companies", "to": "id" }`. The
  value is then a link, and a chosen row shows how many rows of the other table belong to it, both ways.
- **It never opens empty.** It starts with the table that has most links. With `sets: { "table": "id" }` the page holds
  which one is open, so any other tile can open one: `sets: { "table": "<its column>" }` and `opens` this tab.
- `sort` is how a table starts, the newest first as a rule.
- **Rows come a hundred at a time**, from the same key. It is asked again with one more arg, `rows`. Filters, groups and
  order run on all of a table, and so does **Export CSV**, which asks for 5,000 at once.
- `restricted: true` on a column keeps its name and says Restricted in place of every value. Leave its values out of the
  answer too: `check` can't see what a key gives away. Who may read a column is the team's to say. Restrict it until they have.
- No part scrolls. The page does, and the names of the columns stay at the top. Give it a tab of its own and `wide: true`.

## The arg `rows`

`{ "table", "where", "group", "sort", "offset", "limit" }`. Each of `where` has a `column` and one of `is`, `has` (letters in
it, whatever their case), or `from` and `to`, both included. Answer with `{ "total", "rows" }`, where `total` counts all rows
that meet the conditions. With `group`, answer with `{ "total", "groups", "of" }`: `groups` has `value` and `rows` for each, the
largest first, and `of` is how many there are. `check` asks a row of each table, up to 30, and one group.

A key of type `code` that does all of it for an SQLite file, with what each table is in `tables.json` beside it:

```python
import json
import sqlite3


def quoted(name):
    return '"' + name.replace('"', '""') + '"'


def tables(rows=None):
    with open("tables.json", encoding="utf-8") as file:
        about = json.load(file)
    db = sqlite3.connect("file:data.db?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    if rows is None:
        count = lambda table: db.execute(f"select count(*) from {quoted(table['id'])}").fetchone()[0]
        return [{**table, "rows": count(table)} for table in about]
    table = next(table for table in about if table["id"] == rows["table"])
    open_columns = [c["id"] for c in table["columns"] if not c.get("restricted")]

    def column(name):
        if name not in open_columns:
            raise ValueError(f"{table['id']} has no column {name} to ask about")
        return quoted(name)

    tests, values = ["1"], []
    for one in rows.get("where") or []:
        name = column(one["column"])
        for word, test in (("is", f"{name} is ?"), ("from", f"{name} >= ?"), ("to", f"{name} <= ?"),
                           ("has", f"instr(lower({name}), lower(?)) > 0")):
            if word in one:
                tests.append(test)
                values.append(one[word])
    found = f"from {quoted(table['id'])} where {' and '.join(tests)}"
    ask = lambda sql, more=(): db.execute(sql, [*values, *more]).fetchall()
    total = ask(f"select count(*) {found}")[0][0]
    page = [min(int(rows.get("limit") or 100), 5000), int(rows.get("offset") or 0)]
    if rows.get("group"):
        by = column(rows["group"])
        groups = ask(f"select {by} as value, count(*) as rows {found} group by 1 order by 2 desc, 1 limit ? offset ?", page)
        of = ask(f"select count(*) from (select 1 {found} group by {by})")[0][0]
        return {"total": total, "groups": [dict(group) for group in groups], "of": of}
    sort = rows.get("sort")
    order = f"{column(sort['column'])} {'desc' if sort.get('desc') else 'asc'} nulls last, 1" if sort else "1"
    names = ", ".join(quoted(name) for name in open_columns)
    return {"total": total, "rows": [dict(row) for row in ask(f"select {names} {found} order by {order} limit ? offset ?", page)]}
```

Not tried with a table of more than fifty thousand rows.

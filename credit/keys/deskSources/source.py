import sys

sys.path.insert(0, "../desk/lib")
from bank import *

import re

# What is made from what. The bag says it in words for each kind of data; here it is as lines of a map.
FLOW = {"spreads": ("swapTrades", "market"), "marks": ("spreads",), "book": ("facilities", "marks", "loanSales", "dealing"), "limits": ("ratings", "book"), "mornings": ("spreads", "filings", "book"), "results": ("book", "marks"),
        "lists": ("filings", "book"), "decisions": ("limits", "mornings", "results"), "pools": ("book",), "systems": ("book",), "loanRequests": ("facilities",), "models": ("spreads",), "notes": ("filings",),
        "deals": ("filings",), "restrictions": ("deals",), "companies": ("SEC",)}
STAFF = "The bank's own records"


def mark(whats):
    if any("invented" in what for what in whats):
        return "invented"
    return "real" if any(what == "real" for what in whats) else "made"


def datasets():
    label = {}
    for line in ask("cpgData", "cpgDataGuide", {}).splitlines():
        parts = [part.strip() for part in line.strip("|").split("|")]
        if len(parts) == 3 and parts[1].startswith("`cpgData."):
            label[parts[1].strip("`")] = parts[0]
    found = {}
    for x in q("select * from about_table where dataset <> 'cpgData.sources'"):
        at = found.setdefault(x["dataset"].split(".")[1], {"tables": [], "whats": [], "label": label.get(x["dataset"], x["dataset"])})
        at["tables"].append(x["name"])
        at["whats"].append(x["what"])
    for at in found.values():
        at["mark"], at["publishers"], at["rows"], at["untraced"] = mark(at["whats"]), set(), 0, 0
        last = []
        for name in at["tables"]:
            columns = {c["name"] for c in q(f'pragma table_info("{name}")')}
            at["rows"] += one(f'select count(*) n from "{name}"')["n"]
            if "src" in columns:
                for y in q(f'select s.publisher p, count(*) n from "{name}" t left join source_file s using(src) group by 1'):
                    if y["p"]:
                        at["publishers"].add(y["p"])
                    else:
                        at["untraced"] += y["n"]
            else:
                at["untraced"] += one(f'select count(*) n from "{name}"')["n"]
            dated = next((c for c in ("day", "known_on", "at", "booked_on", "sent_at", "placed_at", "asked_at", "month_end", "month", "round_on", "from_on", "agreed_on") if c in columns), None)
            if dated:
                last.append(one(f'select max("{dated}") d from "{name}"')["d"][:10])
        at["last"] = max(last, default=None)
    return found


def controls():
    """Each control: its name, the kind of data, how many it looked at, and the rows that are wrong."""
    days, count = one("select count(*) n from portfolio_day")["n"], one("select count(*) n from company")["n"]
    size = lambda table: one(f"select count(*) n from {table}")["n"]
    tests = [
        ("fingerprint", "Every file has a fingerprint", "swapTrades", size("source_file"), "select path row, null day, 'No fingerprint' why from source_file where coalesce(sha256, '') = ''"),
        ("twice", "No swap report is there twice", "swapTrades", size("swap_trade"), "select report_id row, min(known_on) day, count(*) || ' times' why from swap_trade group by report_id having count(*) > 1"),
        ("order", "Nothing is known before it happened", "ratings", size("rating") + size("announcement") + size("swap_trade"),
         """select company || ', ' || agency row, known_on day, 'About ' || about_on || ', known ' || known_on why from rating where known_on < about_on
            union all select company, known_on, 'About ' || about_on from announcement where known_on < about_on
            union all select report_id, known_on, 'About ' || about_on from swap_trade where known_on < about_on"""),
        ("days", "Every company has a spread on every day", "spreads", days * count, "select day row, day, (select count(*) from company) - count(*) || ' missing' why from spread_day group by day having count(*) < (select count(*) from company)"),
        ("net", "Net is commitments less sales less protection", "book", size("position_day"), "select company row, day, 'Apart by ' || round(committed_m - sold_open_m - protection_m - net_m, 2) why from position_day where abs(committed_m - sold_open_m - protection_m - net_m) > 0.02"),
        ("total", "Borrowers add up to the book", "book", days, """select d.day row, d.day, 'Apart by ' || round(x.n - d.net_m, 2) why from portfolio_day d join (select day, sum(net_m) n from position_day group by day) x using(day) where abs(x.n - d.net_m) > 0.1"""),
        ("loan", "Every hedge has a loan beside it", "book", one("select count(*) n from hedge_day where day = (select max(day) from hedge_day)")["n"],
         """select h.hedge row, d.day, c.name || ': ' || d.notional_m || ' and nothing lent' why from hedge_day d join hedge h using(hedge) join company c on c.company = h.company where d.day = (select max(day) from hedge_day)
            and not exists (select 1 from loan_day l where l.day = d.day and l.company = h.company and l.committed_m > 0)"""),
        ("gap", "Every gap in the daily report has a cause", "results", size("report_day"), "select day row, day, 'Gap ' || round(gap_m, 3) || ', explained ' || round(explained_m, 3) why from report_day where abs(gap_m - explained_m) > 0.0005"),
        ("basis", "Every decision says what it rested on", "decisions", size("decision"), "select decision row, substr(at, 1, 10) day, 'No basis' why from decision where decision not in (select decision from decision_basis)"),
        ("rated", "Every borrower has an agency rating", "ratings", count, "select name row, null day, 'No filing states one' why from company where company not in (select company from rating where rating is not null)"),
        ("systems", "No difference between systems is open", "systems", size("system_break"), "select system || ', ' || cause row, opened_on day, words why from system_break where fixed_on is null"),
        ("trade", "Every hedge names the dealer it was bought from", "book", size("hedge"), "select hedge row, bought_on day, 'No dealer' why from hedge where coalesce(dealer, '') = ''"),
    ]
    return [{"id": id, "control": name, "type": kind, "checked": checked, "rows": [{**x, "row": str(x["row"])} for x in q(sql)]} for id, name, kind, checked, sql in tests]


def settled():
    return {x["about"]: x for x in ask("work", "workReplies", {}) or []}


def deskSources(view="figures", of=None, part=None, exception=None, run=None):
    PARTS = {"real": "Outside", "invented": "Own records", "made": "Worked out"}
    if view == "controls":
        now = dt.datetime.now().strftime("%Y-%m-%dT%H:%M")
        return [{"id": x["id"], "control": x["control"], "type": x["type"], "checked": x["checked"], "wrong": len(x["rows"]), "failed": bool(x["rows"]), "result": "Failed" if x["rows"] else "Passed", "ran": now} for x in controls()]
    if view == "run":
        now = dt.datetime.now()
        return {"run": now.isoformat(timespec="seconds"), "said": f"Checked {now:%H:%M:%S}"}
    if view == "exceptions":
        kinds = datasets()
        return [{"id": f"control {x['id']}", "kind": "Control", "title": x["control"], "note": f"{len(x['rows'])} of {x['checked']:,}", "from": kinds[x["type"]]["label"]} for x in controls() if x["rows"]]
    if view == "exceptionRows":
        failed = [x for x in controls() if x["rows"]]
        x = next((x for x in failed if f"control {x['id']}" == exception), failed[0] if failed else None)
        return [{"id": f"{x['id']} {i}", "control": x["control"], **row} for i, row in enumerate(x["rows"])] if x else []
    if view == "missing":
        guide = ask("cpgData", "cpgDataGuide", {})
        doors = re.search(r"## Closed doors\n(.*?)\n## ", guide, re.S).group(1).strip()
        gaps = re.findall(r"^- `cpgData\.gap\.\w+`: (.+)$", guide, re.M)
        return doors + "\n\n**Not in the data:** " + "; ".join(gap[:1].lower() + gap[1:] for gap in gaps) + "."
    files = q("select publisher, count(*) files, sum(bytes) bytes, max(fetched_at) fetched, sum(sha256 is not null and sha256 <> '') prints, min(url) url from source_file group by 1 order by 2 desc")
    kinds = datasets()
    if view == "sources" or view == "figures":
        # The market bag records on what terms it holds the same publishers' data; the bank's database does not.
        terms = {}
        for x in ask("cpgQuant", "cpgQuantData", {})["coverage"]:
            for mine, theirs in (("SEC", "SEC company filings"), ("DTCC Data Repository", "DTCC"), ("FRED, ICE BofA and others", "Federal Reserve")):
                if x["source"].startswith(theirs):
                    terms[mine] = x["terms"]
        rows = [{"id": x["publisher"], "source": x["publisher"], "method": "Downloaded file", "terms": terms.get(x["publisher"], "Not recorded"), "noTerms": x["publisher"] not in terms, "files": x["files"], "fetched": x["fetched"][:10],
                 "reaches": sum(x["publisher"] in at["publishers"] for at in kinds.values()), "address": x["url"].split("/")[2], "mark": "real"} for x in files]
        if view == "sources":
            own = [at for at in kinds.values() if at["mark"] == "invented"]
            return rows + [{"id": "own", "source": STAFF, "method": "Made up with the bank", "terms": "Invented", "noTerms": False, "files": None, "fetched": max(at["last"] for at in own if at["last"]), "reaches": len(own), "address": None, "mark": "invented"}]
        done = settled()
        still = [x for x in controls() if x["rows"] and f"control {x['id']}" not in done]
        total = sum(x["files"] for x in files)
        return [{"id": "publishers", "label": "Publishers", "value": len(files)}, {"id": "files", "label": "Files held", "value": total, "digits": 0},
                {"id": "prints", "label": "With a fingerprint", "value": r(100 * sum(x["prints"] for x in files) / total, 0), "unit": "%", "digits": 0, "help": "A short code made from the file, so that a changed file shows"},
                {"id": "terms", "label": "Terms recorded", "value": f"{len(terms)} of {len(files)}", "flag": len(terms) < len(files)}, {"id": "open", "label": "Exceptions open", "value": len(still), "flag": bool(still)}]
    if view == "feeds":
        found = q("""select publisher, substr(path, instr(path, 'raw/') + 4) tail, url, fetched_at, bytes from source_file""")
        feeds = {}
        for x in found:
            at = feeds.setdefault((x["publisher"], x["tail"].split("/")[0]), {"files": 0, "bytes": 0, "fetched": "", "url": x["url"]})
            at["files"], at["bytes"], at["fetched"] = at["files"] + 1, at["bytes"] + x["bytes"], max(at["fetched"], x["fetched_at"])
        fills = {}
        for name, at in kinds.items():
            for table in at["tables"]:
                if any(c["name"] == "src" for c in q(f'pragma table_info("{table}")')):
                    for y in q(f"""select distinct s.publisher p, substr(s.path, instr(s.path, 'raw/') + 4) tail from "{table}" t join source_file s using(src)"""):
                        fills.setdefault((y["p"], y["tail"].split("/")[0]), {})[at["label"]] = table
        return [{"id": f"{publisher} {feed}", "feed": feed, "source": publisher, "address": at["url"].split("?")[0].split(" ")[0][:70], "files": at["files"], "size": r(at["bytes"] / 1e6, 1), "fetched": at["fetched"][:10],
                 "fills": ", ".join(fills.get((publisher, feed), {})) or "Nothing directly", "table": next(iter(fills.get((publisher, feed), {}).values()), "source_file")} for (publisher, feed), at in sorted(feeds.items(), key=lambda x: -x[1]["files"])]
    if view == "note":
        if of == "sources":
            return f"{len(files)} outside, 1 inside"
        return f"{len(kinds)} types of data" if of == "flow" else f"{one('select count(*) n from about_table')['n']} tables"
    if view == "boxes":
        tests = controls()
        number = lambda mark: sum(at["mark"] == mark for at in kinds.values())
        return [{"id": "sources", "part": None, "label": "Sources", "value": len(files)}, {"id": "real", "part": "Outside", "label": "Outside data", "value": number("real"), "note": "types"},
                {"id": "own", "part": "Own records", "label": "Own records", "value": number("invented"), "note": "types"}, {"id": "made", "part": "Worked out", "label": "Worked out", "value": number("made"), "note": "types"},
                {"id": "controls", "part": None, "label": "Controls passed", "value": f"{sum(not x['rows'] for x in tests)} of {len(tests)}", "flag": any(x["rows"] for x in tests)}]
    tests = controls()
    done, open_by = settled(), {}
    for x in tests:
        open_by.setdefault(x["type"], []).append({**x, "rows": [] if f"control {x['id']}" in done else x["rows"]})
    if view == "register":
        rows = []
        for name, at in kinds.items():
            mine = open_by.get(name, [])
            rows.append({"id": name, "type": at["label"], "part": PARTS[at["mark"]], "mark": at["mark"], "from": ", ".join(sorted(at["publishers"])) or ", ".join(kinds[x]["label"] if x in kinds else x for x in FLOW.get(name, ())) or STAFF, "rows": at["rows"], "last": at["last"],
                         "traced": r(100 * (1 - at["untraced"] / at["rows"]), 0) if at["mark"] != "invented" and at["publishers"] else None, "controls": len(mine), "open": sum(bool(x["rows"]) for x in mine), "any": any(x["rows"] for x in mine), "table": at["tables"][0]})
        return [x for x in rows if part in (None, x["part"])]
    if view == "map":
        links = [{"from": publisher, "to": name} for name, at in kinds.items() for publisher in sorted(at["publishers"])] + [{"from": a, "to": b} for b, many in FLOW.items() for a in many]
        reached = {x["to"] for x in links}
        links += [{"from": STAFF, "to": name} for name in kinds if name not in reached]
        used = {x["from"] for x in links}
        fresh = q("select known_on date, 'DTCC Data Repository' source, 'swapTrades' stop, count(*) rows from swap_trade group by 1 union all select known_on, 'SEC', 'filings', count(*) from filing group by 1 union all select known_on, 'FRED, ICE BofA and others', 'market', count(*) from index_day group by 1")
        since = sorted({x["date"][:10] for x in fresh})[-60:]
        return {"sources": [{"id": x["publisher"], "label": x["publisher"]} for x in files if x["publisher"] in used] + [{"id": STAFF, "label": STAFF}],
                "stops": [{"id": name, "label": at["label"], "rows": at["rows"], "table": at["tables"][0], "trouble": f"{n} open" if (n := sum(bool(x["rows"]) for x in open_by.get(name, []))) else None} for name, at in kinds.items()],
                "links": links, "arrivals": [{**x, "date": x["date"][:10]} for x in fresh if x["date"][:10] >= since[0]]}
    raise ValueError(f"no view {view}")

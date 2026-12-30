"""Reading cpg.sqlite. Read-only, standard library only. Works from any folder that holds cpg.sqlite beside lib/."""
import json, os, re, sqlite3, time
import datetime as D

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(HERE, "cpg.sqlite")
PAGES = os.path.join(HERE, "build", "pages.json")
FIRST, LAST = "2025-07-01", "2026-12-24"


def connect():
    c = sqlite3.connect("file:%s?mode=ro&immutable=1" % DB.replace("?", "%3f"), uri=True)
    c.execute("pragma query_only=1")
    return c


def pages():
    return json.load(open(PAGES, encoding="utf-8"))


def rows(c, sql, *a):
    cur = c.execute(sql, a)
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur]


def one(c, sql, *a):
    r = rows(c, sql, *a)
    return r[0] if r else None


# ------------------------------------------------------------------ your own query
def query(sql, params=None, limit=200, seconds=20):
    if not sql or not re.match(r"(?is)^\s*(--[^\n]*\n\s*)*(select|with|explain|values|pragma\s+table_info)", sql):
        raise ValueError("a read-only query: start with select or with")
    c = connect()
    end = time.time() + seconds
    c.set_progress_handler(lambda: 1 if time.time() > end else 0, 50000)
    try:
        cur = c.execute(sql, params or [])
        names = [d[0] for d in cur.description or []]
        got = cur.fetchmany(int(limit) + 1)
    except sqlite3.OperationalError as e:
        if "no such column" in str(e) or "no such table" in str(e):
            raise ValueError("%s. Ask cpgDataTables for the names, or {\"table\": \"...\"} for one table's columns" % e)
        if "interrupted" in str(e):
            raise ValueError("stopped after %d seconds: narrow the query" % seconds)
        raise
    more = len(got) > int(limit)
    return {"columns": names, "rows": [list(r) for r in got[:int(limit)]], "more": more}


def tables(table=None):
    c = connect()
    if table:
        t = one(c, "select * from about_table where name=?", table)
        if not t:
            raise ValueError("no table %s. Leave table out for the list" % table)
        t["columns"] = {r["column_name"]: r["meaning"] or "" for r in rows(c, "select column_name,meaning from about_column a where table_name=? order by (select cid from pragma_table_info(a.table_name) p where p.name=a.column_name)", table)}
        t["first_rows"] = rows(c, "select * from %s limit 2" % table)
        return t
    out = ["# Tables", "", "Amounts ending in _m are millions of US dollars; _bp is basis points. about_on is the day a thing is about, known_on or known_at when the bank had it. A row with known_on = a day was in hand on the evening of that day, so for the next morning use known_on < that morning. company is a short id: join company for the name.", ""]
    last = None
    for r in c.execute("select dataset,name,what,one_row_is,rows from about_table order by case when what like 'real%' then 0 when what='about' then 2 else 1 end, dataset, rowid"):
        if r[0] != last:
            out.append("\n**%s**" % r[0])
            last = r[0]
        cols = ", ".join(x for (x,) in c.execute("select name from pragma_table_info(?) order by cid", (r[1],)))
        out.append("- `%s` (%s, %s rows): %s. %s" % (r[1], r[2], format(r[4], ","), r[3], cols))
    return "\n".join(out)


# ------------------------------------------------------------------ finding your way
def day_on_or_before(c, d):
    r = c.execute("select max(day) from portfolio_day where day<=?", (d,)).fetchone()[0]
    if not r:
        raise ValueError("the book starts on %s" % FIRST)
    return r


def day_before(c, d):
    return c.execute("select max(day) from portfolio_day where day<?", (d,)).fetchone()[0]


def find_company(c, text):
    t = text.strip()
    t = t.split(".", 1)[1] if t.startswith("cpgCo.") else t
    r = one(c, "select * from company where company=? or lower(name)=lower(?)", t.upper(), t)
    if r:
        return r
    got = rows(c, "select * from company where name like ? order by length(name)", "%" + t + "%")
    return got[0] if got else None


def moment_page(k):
    P = pages()
    m = P["moments"][k]
    c = connect()
    out = ["# %s" % m["t"], "", "`wf.moment.%s`" % k, "", "**Must be on hand:** %s" % m["need"], "", "**Arrives late, wrong or not at all:** %s" % m["wrong"], "", "**A day to start from:** %s. %s" % (m["day"], m["look"]), "", "## Data", ""]
    for d in m["d"]:
        x = P["datasets"][d]
        out.append("- `cpgData.%s`: %s. Tables: %s" % (d, x["title"], ", ".join(x["tables"])))
    g = [k2 for k2, v in P["gaps"].items() if k in v["moments"]]
    if g:
        out += ["", "## What is missing", ""] + ["- `cpgData.gap.%s`: %s" % (x, P["gaps"][x]["title"]) for x in g]
    for ask, sql in m["q"]:
        r = query(sql, limit=25)
        out += ["", "## %s" % ask, "", "```sql\n%s\n```" % sql, "", "| " + " | ".join(r["columns"]) + " |", "|" + "---|" * len(r["columns"])]
        out += ["| " + " | ".join("" if v is None else str(v) for v in q) + " |" for q in r["rows"]]
        if r["more"]:
            out.append("More rows follow.")
    n = c.execute("select count(*) from decision where moment=?", (k,)).fetchone()[0]
    out += ["", "The desk made %d decisions in this moment: `select * from decision where moment='%s'`. Then `cpgDataBook` with a day, `cpgDataKnown` with a company and a time." % (n, k)]
    return "\n".join(out)


def where(id):
    P = pages()
    t = id.strip()
    s = re.sub(r"^(wf\.moment\.|cpgData\.gap\.|cpgData\.|cpgCo\.)", "", t)
    if s in P["moments"]:
        return moment_page(s)
    if t.startswith("cpgData.") or s in P["datasets"] or s in P["gaps"]:
        return page(t if t.startswith("cpgData.") else ("cpgData.gap." if s in P["gaps"] else "cpgData.") + s)
    c = connect()
    if c.execute("select 1 from about_table where name=?", (s,)).fetchone():
        return tables(s)
    x = find_company(c, t)
    if x:
        return company(x["company"])
    ws = [w for w in re.findall(r"\w+", t.lower()) if len(w) > 2]
    if not ws:
        raise ValueError("give a moment, a company, a table or a few words")
    hit = lambda text: all(w in text.lower() for w in ws)
    out = {"moments": ["wf.moment.%s: %s" % (k, m["t"]) for k, m in P["moments"].items() if hit(json.dumps(m))], "datasets": ["cpgData.%s: %s" % (k, d["title"]) for k, d in P["datasets"].items() if hit(json.dumps(d))],
           "gaps": ["cpgData.gap.%s: %s" % (k, g["title"]) for k, g in P["gaps"].items() if hit(json.dumps(g))]}
    like = " and ".join("words like ?" for _ in ws)
    out["notes"] = rows(c, "select note,at,by,company,words from note where %s order by at limit 12" % like, *["%" + w + "%" for w in ws])
    out["decisions"] = rows(c, "select decision,at,company,moment,choice,why from decision where %s order by at limit 12" % like.replace("words", "(why||' '||choice)"), *["%" + w + "%" for w in ws])
    out["announcements"] = rows(c, "select filing,company,known_on,kinds,substr(coalesce(release,says),1,160) as opening from announcement where %s order by known_on limit 12" % like.replace("words", "(coalesce(says,'')||' '||coalesce(release,''))"), *["%" + w + "%" for w in ws])
    if not any(out.values()):
        raise ValueError("nothing found for %r. Try fewer words, or no words in cpgDataGuide" % id)
    return out


def table_md(rs, cols=None):
    if not rs:
        return "None."
    cols = cols or list(rs[0])
    f = lambda v: "" if v is None else ("%g" % round(v, 3) if isinstance(v, float) else str(v))
    return "\n".join(["| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)] + ["| " + " | ".join(f(r[k]).replace("\n", " ").replace("|", "/") for k in cols) + " |" for r in rs])


def page(arc):
    P = pages()
    if arc.startswith("cpgData.gap."):
        g = P["gaps"][arc[12:]]
        return "# %s\n\n%s\n\nMatters for: %s" % (g["title"], g["words"], ", ".join("`wf.moment.%s`" % m for m in g["moments"]))
    k = arc.split(".", 1)[1]
    if k not in P["datasets"]:
        raise ValueError("no page for %s" % arc)
    d, c = P["datasets"][k], connect()
    out = ["# %s" % d["title"], "", "**Why it is here.** %s" % d["why"], "", "**It can tell you**", ""] + ["- " + x for x in d["can"]] + ["", "**It cannot**", ""] + ["- " + x for x in d["cannot"]]
    if d["rejected"] not in ("-", ""):
        out += ["", "**Left out.** %s" % d["rejected"]]
    out += ["", "**Where it came from.** %s" % d["from"]]
    if d.get("care"):
        out += ["", "**Take care.** %s" % d["care"]]
    if k == "ratings":
        out += ["", "**No filing we read states a rating for:** %s." % ", ".join(r[0] for r in c.execute("select name from company where company not in (select company from rating) order by name"))]
    if k == "spreads":
        out += ["", "**Traded on fewer than 20 of the days:** %s." % ", ".join("%s (%d)" % r for r in c.execute("select c.name,sum(kind='traded') n from spread_day join company c using(company) group by 1 having n<20 order by n"))]
    out += ["", "## Tables"]
    for t in d["tables"]:
        x = one(c, "select * from about_table where name=?", t)
        out += ["", "`%s` (%s, %s rows). One row is %s." % (t, x["what"], format(x["rows"], ","), x["one_row_is"]), ""]
        out += ["- %s: %s" % (r["column_name"], r["meaning"]) for r in rows(c, "select column_name,meaning from about_column where table_name=? and meaning is not null", t)]
    ms = [m for m, v in P["moments"].items() if k in v["d"]]
    out += ["", "## Serves", ""] + ["- `wf.moment.%s`: %s" % (m, P["moments"][m]["t"]) for m in ms]
    return "\n".join(out)


# ------------------------------------------------------------------ the book
def book(day, when="morning", company=None, sector=None):
    """The book as the bank had it. Morning: what stood the evening before, plus what is still open."""
    c = connect()
    if when not in ("morning", "evening"):
        raise ValueError("when is morning or evening")
    d = day_on_or_before(c, day) if when == "evening" else day_before(c, day)
    if not d:
        raise ValueError("no evening before %s: the book starts on %s. Try the evening of that day" % (day, FIRST))
    at = "%s 08:00" % day if when == "morning" else "%s 23:59" % d
    names = [r[0] for r in c.execute("select company from company")]
    if company:
        x = find_company(c, company)
        if not x:
            raise ValueError("no company %r" % company)
        names = [x["company"]]
    elif sector:
        names = [r[0] for r in c.execute("select company from company where lower(sector) like ?", ("%" + sector.lower() + "%",))]
        if not names:
            raise ValueError("sectors: " + ", ".join(r[0] for r in c.execute("select distinct sector from company")))
    ph = ",".join("?" * len(names))
    out = {"as_of": "evening of %s" % d, "known_by": at}
    if not company and not sector:
        out["whole_book"] = one(c, "select * from portfolio_day where day=?", d)
        out["sectors"] = rows(c, "select sector,companies,committed_m,drawn_m,protection_m,net_m,limit_m from sector_day where day=? order by net_m desc", d)
    out["companies"] = rows(c, "select p.company,c.name,committed_m,drawn_m,undrawn_m,sold_open_m,protection_m,net_m,limit_m,grade,p.spread_bp as our_mark_bp,s.spread_bp as market_bp,s.kind as market_kind,s.last_traded,hedge_value_m,restricted from position_day p join company c using(company) join spread_day s using(day,company) where p.day=? and p.company in (%s) order by net_m desc" % ph, d, *names)
    out["restricted"] = rows(c, "select company,from_at,told_how from restriction where from_at<=? and (until_at is null or until_at>?) and company in (%s)" % ph, at, at, *names)
    out["over_a_limit"] = rows(c, "select scope,name,measure,value_m,limit_m,over_m,days_over from limit_day where day=? and over_m>0" + (" and scope='company' and name in (%s)" % ph if company or sector else ""), d, *(names if company or sector else []))
    out["open_orders"] = rows(c, """select o.trade_order,company,side,placed_at,wanted_m,coalesce((select sum(abs(amount_m)) from fill f where f.trade_order=o.trade_order and traded_on<=?),0) as done_m,worst_spread_bp from trade_order o
        where placed_at<=? and (closed_on is null or closed_on>?) and company in (%s) order by placed_at""" % ph, d, at, d, *names)
    out["sales_not_finished"] = rows(c, "select sale,loan,company,agreed_on,amount_m,price,(select step||'; waiting for '||coalesce(waiting_for,'nothing')||' ('||coalesce(whose_turn,'')||')' from sale_step t where t.sale=s.sale and on_day<=? order by on_day desc,rowid desc limit 1) as state from sale s where agreed_on<=? and (settled_on is null or settled_on>?) and company in (%s)" % ph, d, d, d, *names)
    out["protection_ending_in_90_days"] = rows(c, "select h.hedge,h.company,h.notional_m,h.end_date from hedge h join hedge_day x on x.hedge=h.hedge and x.day=? where x.notional_m>0 and h.end_date<=date(?,'+90 day') and h.company in (%s) order by end_date" % ph, d, d, *names)
    if company:
        n = names[0]
        out["loans"] = rows(c, "select x.loan,l.kind,x.committed_m,x.drawn_m,x.sold_open_m,(select ends_on from loan_term t where t.loan=x.loan and from_on<=? order by from_on desc limit 1) as ends_on,l.secured,l.margin_bp from loan_day x join loan l using(loan) where x.day=? and x.company=? and x.committed_m>0", d, d, n)
        out["protection"] = rows(c, "select x.hedge,h.reference_name,x.notional_m,h.end_date,h.coupon_bp,h.traded_spread_bp,x.value_m,x.per_bp_m,h.dealer from hedge_day x join hedge h using(hedge) where x.day=? and x.company=? and x.notional_m>0 order by end_date", d, n)
        out["other_systems_say"] = rows(c, "select s.loan,s.system,item,loan_system as ours,other_system as theirs,difference_m,cause from system_difference s join system_break b using(break) where day=? and s.company=?", d, n)
        out["traded_but_not_entered"] = rows(c, "select * from fill where traded_on<=? and booked_on>? and hedge in (select hedge from hedge where company=?)", d, d, n)
    return out


def changes(frm, to, company=None):
    """Everything that moved the book between two evenings, entry by entry, with the totals tied up."""
    c = connect()
    a, b = day_on_or_before(c, frm), day_on_or_before(c, to)
    if a >= b:
        raise ValueError("from must be before to; both are taken as evenings")
    x = find_company(c, company) if company else None
    if company and not x:
        raise ValueError("no company %r" % company)
    cid = x["company"] if x else None
    w, args = (" and company=?", [cid]) if x else ("", [])
    src = "position_day where day=? and company=?" if x else "portfolio_day where day=?"
    m = "committed_m,drawn_m,sold_open_m,protection_m,net_m,hedge_value_m" + (",limit_m,grade,spread_bp" if x else ",per_bp_m,average_spread_bp")
    s0, s1 = one(c, "select %s from %s" % (m, src), a, *args), one(c, "select %s from %s" % (m, src), b, *args)
    led = rows(c, "select kind,count(*) as entries,round(sum(d_committed),1) as committed,round(sum(d_drawn),1) as drawn,round(sum(d_sold_open),1) as sold_open,round(sum(d_protection),1) as protection from ledger where booked_on>? and booked_on<=?%s group by kind order by abs(sum(d_committed))+abs(sum(d_drawn))+abs(sum(d_protection)) desc" % w, a, b, *args)
    out = {"from": "evening of " + a, "to": "evening of " + b, "before": s0, "after": s1, "why": led}
    tie = {k: round(s1[k + "_m"] - s0[k + "_m"] - sum(r[k] or 0 for r in led), 1) for k in ("committed", "drawn", "sold_open", "protection")}
    out["left_unexplained"] = tie
    out["entries"] = rows(c, "select booked_on,about_on,object_id,company,kind,d_committed,d_drawn,d_sold_open,d_protection,words,decision from ledger where booked_on>? and booked_on<=?%s order by abs(d_committed)+abs(d_drawn)+abs(d_protection)+abs(d_sold_open) desc,entry limit 40" % w, a, b, *args)
    out["hedge_result_m"] = one(c, "select round(sum(market_m),3) as spreads,round(sum(time_m),3) as time,round(sum(premium_m),3) as premium,round(sum(trading_m),3) as dealing,round(sum(total_m),3) as total from hedge_day where day>? and day<=?%s" % w, a, b, *args)
    out["loans_estimated_change_m_not_in_the_accounts"] = c.execute("select round(sum(estimated_change_m),3) from loan_day where day>? and day<=?%s" % w, [a, b] + args).fetchone()[0]
    if not x:
        out["biggest_spread_moves"] = rows(c, "select p.company,q.spread_bp as before,p.spread_bp as after,round(p.spread_bp-q.spread_bp,1) as change,p.kind from spread_day p join spread_day q on q.company=p.company and q.day=? where p.day=? order by abs(p.spread_bp/q.spread_bp-1) desc limit 10", a, b)
        out["limits_newly_passed"] = rows(c, "select scope,name,measure,over_m from limit_day p where day=? and over_m>0 and not exists(select 1 from limit_day q where q.day=? and q.scope=p.scope and q.name=p.name and q.measure=p.measure and q.over_m>0)", b, a)
    out["decisions"] = rows(c, "select decision,at,company,choice,amount_m,why from decision where substr(at,1,10)>? and substr(at,1,10)<=?%s order by at limit 40" % w, a, b, *args)
    return out


def known(company, at, days=30, limit=80):
    """What the bank had on one company at a moment, newest first. Nothing later than the moment."""
    c = connect()
    x = find_company(c, company)
    if not x:
        raise ValueError("no company %r" % company)
    n = x["company"]
    at = at if len(at) > 10 else at + " 08:00"
    d = at[:10]
    since = (D.date.fromisoformat(d) - D.timedelta(int(days))).isoformat()
    late = 1 if at[11:] >= "18:00" else 0   # evening data of the same day
    out, add = [], lambda t, kind, words, ref: out.append({"known": t, "kind": kind, "words": words, "row": ref})
    for r in rows(c, "select * from announcement where company=? and known_on>=? and known_on<=?", n, since, d):
        t = r["public_at"]
        if t <= at:
            add(t, "announcement", "%s. %s" % (r["kinds"], (r["release"] or r["says"] or "")[:260]), "announcement %s" % r["filing"])
    for r in rows(c, "select * from filing where company=? and form not like '8-K%%' and known_on>=? and known_on<=?" , n, since, d):
        t = r["public_at"]
        if t <= at:
            add(t, "filing", r["form"], "filing %s" % r["filing"])
    for r in rows(c, "select * from rating where company=? and (known_on<? or (known_on=? and ?))", n, d, d, late):
        if r["known_on"] >= since:
            add(r["known_on"], "rating", "%s %s %s%s" % (r["agency"], r["rating"] or "", r["outlook"] or "", ", about %s" % r["about_on"]), "rating %s" % r["id"])
    for r in rows(c, "select known_on,count(*) as n,sum(used) as u,round(min(case when used then spread_bp end)) as lo,round(max(case when used then spread_bp end)) as hi from swap_trade where company=? and known_on>=? and (known_on<? or (known_on=? and ?)) group by 1", n, since, d, d, late):
        add(r["known_on"] + " 18:00", "public trades", "%d reports, %d used%s" % (r["n"], r["u"], ", %d to %d bp" % (r["lo"], r["hi"]) if r["u"] else ""), "swap_trade known_on %s" % r["known_on"])
    for r in rows(c, "select * from note where company=? and at>=? and at<=?", n, since, at):
        add(r["at"], "note, " + r["kind"], "%s: %s" % (r["by"], r["words"]), "note %d" % r["note"])
    for r in rows(c, "select * from decision where company=? and at>=? and at<=?", n, since, at):
        add(r["at"], "decision", "%s: %s. %s" % (r["by"], r["choice"], r["why"]), "decision %d" % r["decision"])
    for r in rows(c, "select * from ledger where company=? and booked_on>=? and kind<>'opening' and (booked_on<? or (booked_on=? and ?))", n, since, d, d, late):
        add(r["booked_on"] + " 19:00", "book", "%s %s: committed %+g, drawn %+g, protection %+g%s" % (r["object_id"], r["kind"], r["d_committed"], r["d_drawn"], r["d_protection"], ", about %s" % r["about_on"] if r["about_on"] != r["booked_on"] else ""), "ledger %d" % r["entry"])
    for r in rows(c, "select * from restriction where company=? and from_at<=?", n, at):
        add(r["from_at"], "restriction", r["words"] + (" Lifted %s." % r["until_at"] if r["until_at"] and r["until_at"] <= at else ""), "restriction %d" % r["id"])
    out.sort(key=lambda r: r["known"], reverse=True)
    std = [one(c, "select agency,rating,outlook,about_on,known_on from rating where company=? and agency=? and rating is not null and (known_on<? or (known_on=? and ?)) order by about_on desc, known_on desc limit 1", n, a, d, d, late) for a in ("Moody's", "S&P", "Fitch")]
    b = book(d, "evening" if late else "morning", n) if d > FIRST or late else None
    return {"company": x["name"], "at": at + " New York", "position": b and {k: b[k] for k in ("as_of", "companies", "loans", "protection", "restricted", "open_orders", "sales_not_finished", "over_a_limit")}, "last_known_ratings": [s for s in std if s], "timeline": out[:int(limit)], "more": len(out) > int(limit)}


def company(arc):
    c = connect()
    x = find_company(c, arc)
    if not x:
        raise ValueError("no company %r" % arc)
    n = x["company"]
    out = ["# %s" % x["name"], "", "`%s` in every table. %s, %s, %s.%s" % (n, x["sector"], x["region"], x["country"], " SEC number %s." % x["sec_number"] if x["sec_number"] else " Files nothing with the SEC that we could use."), "", "## Position", ""]
    out.append(table_md(rows(c, "select day,committed_m,drawn_m,protection_m,sold_open_m,net_m,limit_m,grade,spread_bp from position_day where company=? and (day=? or day in (select max(day) from portfolio_day group by substr(day,1,7)))", n, FIRST)))
    k = one(c, "select sum(kind='traded') as t,count(*) as n,round(min(case when kind='traded' then spread_bp end)) as lo,round(max(case when kind='traded' then spread_bp end)) as hi from spread_day where company=?", n)
    out += ["", "Its swaps traded on %d of %d days, between %d and %d basis points." % (k["t"], k["n"], k["lo"] or 0, k["hi"] or 0), "", "## Real credit lines", "", table_md(rows(c, "select kind,amount_m,currency,ends,secured,'' as change,known_on,filing from facility_public where company=? union all select kind,amount_m,currency,ends,secured,change,known_on,filing from facility_change where company=? order by known_on", n, n)), "", "## Our loans: what is real about them", "", table_md(rows(c, "select loan,field,value,label,words from loan_basis where company=? order by loan,field", n)), "", "## Agency ratings in filings", "",
            table_md(rows(c, "select agency,rating,outlook,what,about_on,known_on,note from rating where company=? order by known_on,agency", n)), "", "## Deals", "", table_md(rows(c, "select kind,other,announced_on,latest_state,words from deal where company=?", n)), "", "## Announcements", ""]
    out.append(table_md(rows(c, "select known_on,kinds,substr(coalesce(release,says),1,130) as opening from announcement where company=? order by known_on", n)))
    out += ["", "## What the desk decided", "", table_md(rows(c, "select decision,at,moment,by,choice,amount_m,why from decision where company=? order by at", n)), "", "## Notes", "", table_md(rows(c, "select at,by,kind,words from note where company=? order by at", n)),
            "", "Next: `cpgDataKnown` on `cpgData` with {\"company\": \"%s\", \"at\": \"2026-03-10 09:00\"}, `cpgDataBook` with a day, or `cpgDataQuery`." % n]
    return "\n".join(out)


def trace(table, key):
    """From one row back to its source file or to what it rested on."""
    c = connect()
    if not c.execute("select 1 from about_table where name=?", (table,)).fetchone():
        raise ValueError("no table %s" % table)
    pk = [r[1] for r in c.execute("pragma table_info(%s)" % table) if r[5]]
    if len(pk) == 1:
        r = one(c, "select * from %s where %s=?" % (table, pk[0]), key)
    elif isinstance(key, dict):
        r = one(c, "select * from %s where %s" % (table, " and ".join("%s=?" % k for k in key)), *key.values())
    else:
        r = one(c, "select * from %s where rowid=?" % table, key)
    if not r:
        raise ValueError("no such row. key is the first column, or {column: value}")
    out = {"row": r}
    if r.get("src"):
        out["source"] = one(c, "select * from source_file where src=?", r["src"])
    if r.get("filing"):
        out["filing"] = one(c, "select f.*,s.url from filing f join source_file s using(src) where filing=?", r["filing"])
    if table == "spread_day":
        out["trades"] = rows(c, "select t.trade,executed_at,end_date,notional,capped,coupon_bp,upfront,side,spread_bp,report_id,s.path,line from swap_trade t join source_file s using(src) where company=? and used=1 and known_on>(select coalesce(max(day),'2000-01-01') from spread_day where day<?) and known_on<=?", r["company"], r["last_traded"] or r["day"], r["last_traded"] or r["day"])
    d = r.get("decision")
    if d:
        out["decision"] = one(c, "select * from decision where decision=?", d)
        out["rested_on"] = rows(c, "select kind,ref,known_at,says from decision_basis where decision=?", d)
        out["led_to"] = {"orders": rows(c, "select trade_order,side,wanted_m,filled_m,status from trade_order where decision=?", d), "sales": rows(c, "select sale,amount_m,price,status from sale where decision=?", d), "entries": rows(c, "select entry,booked_on,object_id,kind,d_committed,d_protection from ledger where decision=?", d)}
    return out


def guide():
    c = connect()
    n = lambda q: c.execute(q).fetchone()[0]
    a, b = one(c, "select * from portfolio_day where day=?", FIRST), one(c, "select * from portfolio_day where day=?", LAST)
    P = pages()
    txt = open(os.path.join(HERE, "guide.md"), encoding="utf-8").read()
    ms = "\n".join("| %s | `%s` | %s: %s |" % (m["t"], "wf.moment." + k, m["day"], m["look"]) for k, m in P["moments"].items())
    ds = "\n".join("| %s | `cpgData.%s` | %s |" % (d["title"], k, ", ".join(d["tables"])) for k, d in P["datasets"].items())
    gs = "\n".join("- `cpgData.gap.%s`: %s" % (k, g["title"]) for k, g in P["gaps"].items())
    cl = "\n".join("- **%s**: %s. %s" % (x["site"], x["how"], x["would"]) for x in P["closed"])
    names, basis = {"line": "A credit line that exists", "ends": "Its last day", "committed": "Size of our share", "drawn": "What is drawn"}, []
    got = {(f, l): x for f, l, x in c.execute("select field,case label when 'real seat size' then 'real' else label end,sum(d.committed_m) from loan_basis b join loan_day d using(loan) where d.day=? group by 1,2", (LAST,))}
    for f, say in names.items():
        t = sum(x for (g, _), x in got.items() if g == f)
        basis.append("| %s | %s |" % (say, " | ".join("%d%%" % round(100 * got.get((f, l), 0) / t) for l in ("real", "estimated", "invented"))))
    v = dict(BASIS="\n".join(basis), MOMENTS=ms, DATASETS=ds, GAPS=gs, CLOSED=cl, companies=n("select count(*) from company"), days=n("select count(*) from portfolio_day"), trades=format(n("select count(*) from swap_trade"), ","), used=format(n("select sum(used) from swap_trade"), ","), traded=format(n("select count(*) from spread_day where kind='traded'"), ","),
             filled=format(n("select count(*) from spread_day where kind<>'traded'"), ","), pct=round(100 * n("select avg(kind='traded') from spread_day")), ann=n("select count(*) from announcement"), files=format(n("select count(*) from source_file"), ","), c0=format(round(a["committed_m"] / 1000, 1)), c1=format(round(b["committed_m"] / 1000, 1)),
             d1=format(round(b["drawn_m"] / 1000, 1)), p0=round(100 * a["protection_m"] / a["committed_m"]), p1=round(100 * b["protection_m"] / b["committed_m"]), pn=round(n("select sum(hedge_pnl_m) from portfolio_day")), dec=n("select count(*) from decision"), notes=n("select count(*) from note"), orders=n("select count(*) from trade_order"), sales=n("select count(*) from sale"), mb=round(os.path.getsize(DB) / 1e6), tables=n("select count(*) from about_table"))
    return re.sub(r"\{\{(\w+)\}\}", lambda m: str(v[m[1]]), txt)

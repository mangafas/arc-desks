import sys

sys.path.insert(0, "../desk/lib")
from bank import *
import re

KINDS = {"loan": "Loan request", "limit": "Limit notice", "result": "Question on results", "sweep": "Who is hit", "pool": "Investor question", "item": "Open item"}
UNKNOWN = "Not recorded"


def every(m):
    who, rows = names(), []

    def add(kind, number, at, by, text, answered, answer, company=None):
        done = bool(answered and answered[:10] < m.before)
        rows.append({"id": f"{kind} {number}", "kind": KINDS[kind], "at": at, "by": by, "text": text, "company": company, "about": who.get(company, {}).get("name"),
                     "state": "Answered" if done else "Waiting", "answeredAt": answered if done else None, "answer": answer if done else None})
    for x in q("select * from loan_request where asked_at < ?", m.before):
        add("loan", x["request"], x["asked_at"], role(x["asked_by"]), f"{who[x['company']]['name']}: {x['asked_for']}. {x['asked_m']:g} million.", x["decided_at"],
            f"{sentence(x['outcome'])}, {x['given_m'] or 0:g} million. {x['why'] or ''}", x["company"])
    for x in q("select * from limit_notice where sent_at < ?", m.before):
        name = who[x["name"]]["name"] if x["scope"] == "company" else x["name"]
        add("limit", x["notice"], x["sent_at"], UNKNOWN, f"{name}: {x['measure']} {x['value_m']:g} against a limit of {x['limit_m']:g}, over by {x['over_m']:g}. {sentence(x['cause'])}.",
            x["answered_at"], x["answer"], x["name"] if x["scope"] == "company" else None)
    for x in q("select * from hedge_review where question is not null and month || '-31' < ?", m.before):
        # The month is on record, the day is not.
        add("result", x["month"], x["month"], role(x["asked_by"]), x["question"], x["month"] if x["answer"] else None, x["answer"])
    for x in q("select * from sweep where asked_at < ?", m.before):
        add("sweep", x["sweep"], x["asked_at"], role(x["asked_by"]), x["question"], x["sent_at"], x["words"])
    for x in q("select * from pool_question where asked_on < ?", m.before):
        add("pool", x["question"], x["asked_on"], f"Investor, {x['pool']}", x["asked"], x["answered_on"], x["answer"])
    for x in q("select * from open_item where opened_on < ?", m.before):
        add("item", x["item"], x["opened_on"], UNKNOWN, x["words"], x["closed_on"], x["closed_words"], x["company"])
    return rows


def said(text):
    """Days in a request as they are said, not as they are stored."""
    return re.sub(r"\b\d{4}-\d\d-\d\d\b", lambda found: long_day(found.group()), text)


def deskRequests(view="inbox", day=None, kind=None, state=None, request=None, company=None):
    m = Morning(day)
    rows = every(m)
    replies = {}
    for x in ask("work", "workReplies", {}) or []:
        replies.setdefault(x["about"], x)
    for x in rows:
        ours = replies.get(x["id"])
        if ours and x["state"] == "Waiting":
            x.update(state="Answered", answeredAt=ours["at"], answer=ours.get("text") or ours.get("answer"))
    waiting = sorted((x for x in rows if x["state"] == "Waiting"), key=lambda x: x["at"])
    rows = waiting + sorted((x for x in rows if x["state"] != "Waiting"), key=lambda x: x["at"], reverse=True)
    for x in rows:
        x.update(text=said(x["text"]), when=x["at"][:10])
    if view == "count":
        return len(waiting)
    if view == "text":
        x = next((x for x in rows if x["id"] == request), None)
        if x is None:
            return ""
        told = f"From: {x['by'].lower() if x['by'] == UNKNOWN else x['by']} · {x['kind']} · {x['at']}" + (f" · {x['about']}" if x["about"] else "") + f"\n\n{x['text']}"
        return told + (f"\n\n**Answered {x['answeredAt']}**\n\n{x['answer'] or 'The answer is not on record.'}" if x["state"] == "Answered" else "")
    if view == "side":
        # The right side of the page: every run until a request is chosen, then that request, its runs and the answer.
        columns = [{"id": "title", "label": "Asked"}, {"id": "kind", "label": "Kind", "kind": "tag"}, {"id": "state", "label": "State", "kind": "tag"}, {"id": "by", "label": "From"}, {"id": "at", "label": "Started", "kind": "time"}, {"id": "ended", "label": "Ended", "kind": "time"}]
        runs = {"title": "Runs", "component": "grid", "wide": True, "empty": "Runs 0", "ask": {"arc": "work", "key": "workRuns", "args": {"about": request}}, "options": {"columns": columns}, "sets": {"run": "id"}}
        send = {"title": "Send to Arc", "component": "send", "wide": True, "sets": {"run": "id"}, "options": {"kinds": ["lasting"]}}
        if request is None:
            return {"title": "Runs", "tiles": [runs, {**send, "title": "New conversation", "ask": {"arc": "portfolio", "key": "deskRequests", "args": {"view": "draft"}}}]}
        return {"title": "Request", "tiles": [
            {"title": "Request", "component": "text", "wide": True, "ask": {"arc": "portfolio", "key": "deskRequests", "args": {"view": "text", "request": request, "day": day}}},
            {**send, "about": request, "ask": {"arc": "portfolio", "key": "deskRequests", "args": {"view": "draft", "request": request, "day": day}}},
            runs,
            {"title": "Answer", "component": "chat", "wide": True, "empty": "No run has answered", "ask": {"arc": "work", "key": "workRuns", "args": {"run": "$run", "about": request}}},
            {"title": "Our reply", "component": "reply", "wide": True, "about": request, "ask": {"arc": "work", "key": "workReplies", "args": {"about": request}}, "options": {}},
        ]}
    if view == "draft":
        x = next((x for x in rows if x["id"] == request), None)
        return x and {"title": x["text"][:60], "kind": "lasting", "text": f"{x['text']}\n\nAsked by: {x['by']}. "
                      + (f"About {x['about']} (cpgCo.{x['company']}). " if x["company"] else "")
                      + f"Answer from the arcs portfolio, cpgData and cpgQuant, as of the morning of {m.before}. Name the asks each figure came from."}
    return [{**x, "waiting": x["state"] == "Waiting", "waited": business(x["at"][:10], m.evening) if x["state"] == "Waiting" else None, "day": m.asked} for x in rows
            if kind in (None, x["kind"]) and state in (None, x["state"]) and company in (None, x["company"])]

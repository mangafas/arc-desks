import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskSearch(words=None, of=None):
    m = Morning()
    rows = sorted(positions(m), key=lambda x: -x["net"])
    note = lambda x: f"net {x['net']:,.0f} of {x['limit']:,.0f}" if x["limit"] else f"net {x['net']:,.0f}"
    found = [{"id": x["id"], "name": x["name"], "kind": "Borrowers", "note": note(x), "page": "borrower", "sets": {"company": x["id"]}, "also": f"{x['id']} {x['sector']}"} for x in rows]
    sectors = [{"id": x["sector"], "name": x["sector"], "kind": "Sectors", "note": f"net {x['net_m']:,.0f} of {x['limit_m']:,.0f}", "page": "sector", "sets": {"sector": x["sector"]}, "also": ""}
               for x in q("select * from sector_day where day = ? order by net_m desc", m.evening)]
    if of == "sectors":
        return sectors
    measures = [{"id": x["id"], "name": x["name"], "kind": "Measures", "note": x["kind"], "page": x["page"], "also": x["question"]} for x in ask("cpgQuant", "cpgQuantFind", {"words": words} if words else {})]
    if of == "measures":
        return measures
    if not words:
        return found[:5] + sectors[:3] + measures[:3]
    fits = lambda x: all(word in f"{x['name']} {x['also']}".lower() for word in words.lower().split())
    return [x for x in found + sectors if fits(x)][:12] + measures[:5]

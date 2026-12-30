def concentration(holdings, shares=(0.5, 0.8, 0.9), top=25):
    rows = sorted(holdings, key=lambda h: -h["capital"])
    C, E = sum(h["capital"] for h in rows), sum(h["exposure"] for h in rows)
    out, run, exp, i = [], 0.0, 0.0, 0
    for s in sorted(shares):
        while run < s * C - 1e-12 * C:
            run += rows[i]["capital"]
            exp += rows[i]["exposure"]
            i += 1
        out.append({"shareOfCapital": s, "names": i, "shareOfPortfolio": exp / E})
    return {"clusters": out, "top": [{"name": h["name"], "shareOfCapital": h["capital"] / C, "capitalEfficiency": h["capital"] / C / (h["exposure"] / E)} for h in rows[:top]]}

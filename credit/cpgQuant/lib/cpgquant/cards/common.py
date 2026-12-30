"""What several cards share."""
from ..calc import definition, said  # noqa: F401
from ..drawing import *  # noqa: F401,F403

NAME = Col("name", "Company")
SECTOR = Col("sector", "Sector")
BP = Col("spread", "Spread", "bp")
MONEY = lambda id, label, digits=1: Col(id, label, "money", digits, total=True)
CHANGE = lambda id, label: Col(id, label, "bp", signed=True, red=False)


def long(rows, x, names, y="value", series="series"):
    """One row per line per point, for a chart: rows with a column per line become rows with one value."""
    return [{"id": f"{r[x]} {label}", x: r[x], series: label, y: r[k]} for r in rows for k, label in names.items() if r.get(k) is not None]

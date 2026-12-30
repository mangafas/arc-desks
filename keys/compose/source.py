import re


def expand(tab):
    if not isinstance(tab, dict):
        raise ValueError("expected a page or tab object")
    if "pattern" not in tab:
        return tab
    name = tab["pattern"]
    if not isinstance(name, str) or not re.fullmatch(r"kit\.pattern\.[A-Za-z0-9_-]+", name):
        raise ValueError("expected kit.pattern.<name>")
    head = {k: v for k, v in tab.items() if k not in ("pattern", "bind", "tiles")}
    tiles = ask(name, "example", {"bind": tab.get("bind", {})})["tiles"]
    return {**head, "tiles": tiles + tab.get("tiles", [])}


def compose(page):
    result = expand(page)
    if "tabs" in result:
        result["tabs"] = [expand(tab) for tab in result["tabs"]]
    return result

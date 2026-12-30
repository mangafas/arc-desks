import json


def read(name):
    with open(f"{name}.json", encoding="utf-8") as file:
        return json.load(file)


def compose(pattern, bind):
    """Named slots disappear here. A renderer only ever sees ordinary tiles."""
    slots = pattern["slots"]
    if not isinstance(bind, dict) or not bind.keys() <= slots.keys():
        raise ValueError(f"bind must name slots from {', '.join(slots)}")
    tiles = []
    for name, tile in slots.items():
        change = bind.get(name, {})
        if not isinstance(change, dict):
            raise ValueError(f"bind.{name} must be a tile object")
        base = dict(tile)
        if "ask" in change:
            base.pop("data", None)
        if "data" in change:
            base.pop("ask", None)
        tiles.append({**base, **change})
    return tiles


def example(arc, definition=False, bind=None):
    page = read(arc)
    if definition:
        return page
    if "slots" in page:
        return {"title": page["title"], "tiles": compose(page, {} if bind is None else bind)}
    if bind is not None:
        raise ValueError("only a pattern takes bind")
    if arc.startswith("kit.template."):
        return ask("kit", "compose", {"page": page})
    return page

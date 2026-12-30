import json
import os

ICONS = os.path.join(os.path.dirname(os.environ["ARC_KIT_TOOL"]), "icons.json")
PARTS = {
    "the file": {"title", "light", "search", "groups", "areas", "foot", "intro"},
    "an area": {"title", "warm", "open", "items", "groups"},
    "a group": {"title", "items"},
    "an item": {"page", "title", "icon", "under", "count", "lists", "warm"},
}


def wrong(what):
    raise SystemExit(f"sidebar.json: {what}")


def sidebar():
    if not os.path.exists("sidebar.json"):
        return None
    with open("sidebar.json", encoding="utf-8") as file:
        said = json.load(file)
    if not isinstance(said, dict) or not isinstance(said.get("title"), str):
        wrong("needs a title and a list of groups or areas")
    if ("groups" in said) == ("areas" in said):
        wrong("needs a title and a list of groups or areas, one of the two")
    seen = set()

    def only(thing, kind, where):
        """A word that means nothing here is a mistake, and is said."""
        if not isinstance(thing, dict):
            wrong(f"{where} is an object")
        for name in thing:
            if name not in PARTS[kind]:
                wrong(f"{where} has no {name}. It has {', '.join(sorted(PARTS[kind]))}")

    def flag(thing, name, where):
        if not isinstance(thing.get(name, False), bool):
            wrong(f"{name}{where} is true or false")

    def asks(named, where):
        """A search or a count is an ask of its own."""
        if not isinstance(named, dict) or not all(isinstance(named.get(part), str) and named[part] for part in ("arc", "key")):
            wrong(f"{where} needs an arc and a key")

    def there(page, where):
        # `<arc>/<key>` is an answer that is a page, such as kit/world.
        if not isinstance(page, str) or not page:
            wrong(f"{where} needs a page")
        if page == "home":
            wrong("a page can't be called home, which is the arc of all arcs. Call it start")
        if page in seen:
            wrong(f"the page {page} is there twice")
        seen.add(page)
        if "/" not in page and not os.path.exists(f"pages/{page}.json"):
            wrong(f"there is no page {page}")

    def read(groups):
        if not isinstance(groups, list) or not groups:
            wrong("needs a title and a list of groups or areas")
        for group in groups:
            items = group.get("items") if isinstance(group, dict) else None
            if not items:
                wrong("each group needs items")
            only(group, "a group", "a group")
            for item in items:
                only(item, "an item", "an item")
                there(item.get("page"), "an item")
                page = item["page"]
                if not isinstance(item.get("title"), str) or not item["title"]:
                    wrong(f"{page} needs a title")
                for name in ("count", "lists"):
                    if name in item:
                        asks(item[name], f"{name} in {page}")
                flag(item, "warm", f" in {page}")
                if "icon" in item:
                    with open(ICONS, encoding="utf-8") as file:
                        icons = json.load(file)
                    if item["icon"] not in icons:
                        wrong(f"{page} has no icon {item['icon']}. There are {', '.join(icons)}")
                for under in item.get("under", []):
                    there(under, f"under in {page}")

    only(said, "the file", "the file")
    if "search" in said:
        asks(said["search"], "search")
    flag(said, "light", "")
    if "groups" in said:
        for name in ("foot", "intro"):
            if name in said:
                wrong(f"{name} goes with areas")
        read(said["groups"])
        return said
    if not isinstance(said["areas"], list) or not said["areas"]:
        wrong("areas is a list of areas")
    if "foot" in said and not isinstance(said["foot"], str):
        asks(said["foot"], "foot, unless it is text,")
    if "intro" in said:
        name = said["intro"]
        if not isinstance(name, str) or not name.endswith(".html") or name != os.path.basename(name):
            wrong("intro is the name of an .html file beside sidebar.json")
        if not os.path.exists(name):
            wrong(f"there is no {name} for the intro")
    names = set()
    for area in said["areas"]:
        only(area, "an area", "an area")
        title = area.get("title")
        if not isinstance(title, str) or not title:
            wrong("each area needs a title")
        if title in names:
            wrong(f"the area {title} is there twice")
        names.add(title)
        flag(area, "warm", f" in {title}")
        if "open" in area:
            asks(area["open"], f"open in {title}")
        if ("items" in area) == ("groups" in area):
            wrong(f"{title} needs items or groups, one of the two")
        read(area["groups"] if "groups" in area else [{"items": area["items"]}])
    return said

import json


def page(arc):
    with open(f"{arc}.json", encoding="utf-8") as file:
        value = json.load(file)
    if not isinstance(value, dict):
        return value
    tabs = value.get("tabs")
    uses_pattern = isinstance(tabs, list) and any(isinstance(t, dict) and "pattern" in t for t in tabs)
    if "pattern" in value or uses_pattern:
        return ask("kit", "compose", {"page": value})
    return value

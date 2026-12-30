"""The bank's book as it stood on a day, or on the newest one."""
import hashlib
from functools import cached_property

from .data import HERE, Data, fingerprint


def _code():
    root = HERE.parent
    h = hashlib.sha256()
    for p in sorted([*root.rglob("*.py"), *(root / "metrics").glob("*.json")]):
        h.update(str(p.relative_to(root)).encode() + b"\0" + p.read_bytes())
    return h.hexdigest()


class Book:
    def __init__(self, day=None, when="morning", data=None):
        self.data = data if isinstance(data, Data) else Data(data)
        self.day, self.when = day or self.data.span()[1], when
        self.evening = self.data.evening(self.day, when)

    @cached_property
    def companies(self):
        return self.data.companies(self.evening)

    @cached_property
    def hedges(self):
        return self.data.hedges(self.evening)


def book(day=None, when="morning", data=None):
    return Book(day, when, data)

"""cpgquant: the quant library of the credit portfolio desk. The same day and settings always give the same numbers.

    from cpgquant import run, CALCS
    run("economicCapital", day="2025-11-14", confidence=0.999)["result"]
    run("probabilityOfDefault", company="F", method="bsm")
"""
from .calc import BASIS, CALCS, TOPICS, find, run
from .market import Market
from .measures import Book, book
from . import calcs  # noqa: F401  declares every calculation

__all__ = ["BASIS", "CALCS", "TOPICS", "Book", "Market", "book", "find", "run"]

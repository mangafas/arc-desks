import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "lib"))
import cd


def cpgDataBook(day, when='morning', company=None, sector=None, arc=None, **extra):
    if extra:
        raise ValueError("unknown argument: %s" % sorted(extra))
    return cd.book(day, when, company, sector)

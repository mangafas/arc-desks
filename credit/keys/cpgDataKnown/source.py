import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "lib"))
import cd


def cpgDataKnown(company, at, days=30, limit=80, arc=None, **extra):
    if extra:
        raise ValueError("unknown argument: %s" % sorted(extra))
    return cd.known(company, at, days, limit)

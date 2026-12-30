import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "lib"))
import cd


def cpgDataFrom(arc=None, id=None, **extra):
    if extra:
        raise ValueError("unknown argument: %s" % sorted(extra))
    return cd.where(id) if id else cd.guide()

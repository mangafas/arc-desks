import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "lib"))
import cd


def cpgDataQuery(sql, params=None, limit=200, arc=None, **extra):
    if extra:
        raise ValueError("unknown argument: %s" % sorted(extra))
    return cd.query(sql, params, limit)

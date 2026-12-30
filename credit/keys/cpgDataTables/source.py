import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "lib"))
import cd


def cpgDataTables(arc=None, table=None, **extra):
    if extra:
        raise ValueError("unknown argument: %s" % sorted(extra))
    return cd.tables(table)

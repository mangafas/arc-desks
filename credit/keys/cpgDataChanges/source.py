import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "lib"))
import cd


def cpgDataChanges(to, company=None, arc=None, **extra):
    frm = extra.pop("from", None)
    if extra or not frm:
        raise ValueError("args are from, to and company")
    return cd.changes(frm, to, company)

import sys
sys.path.insert(0, "lib")
from cpgquant.views import rows_of


def cpgQuantViewRows(view, arc=None, **settings):
    return rows_of(view, settings)

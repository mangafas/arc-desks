import sys
sys.path.insert(0, "lib")
from cpgquant.views import save


def cpgQuantViewSave(arc=None, **said):
    return save(**said)

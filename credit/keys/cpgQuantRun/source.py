import sys
sys.path.insert(0, "lib")
from cpgquant.card import answer, own


def cpgQuantRun(arc, setup=None, **args):
    return answer(own(arc), setup, **args)

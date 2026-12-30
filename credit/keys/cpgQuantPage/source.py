import sys
sys.path.insert(0, "lib")
from cpgquant.card import own, page


def cpgQuantPage(arc):
    return page(own(arc))

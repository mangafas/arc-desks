import sys
sys.path.insert(0, "lib")
from cpgquant.card import own, settings


def cpgQuantSettings(arc, only=None):
    return settings(own(arc), only)

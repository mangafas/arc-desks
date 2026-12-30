import sys
sys.path.insert(0, "lib")
from cpgquant.card import own, tiles


def cpgQuantTile(arc, view=None, setup=None, **args):
    return tiles(own(arc), view, setup, **args)

import sys
sys.path.insert(0, "lib")
from cpgquant.card import draw, own


def cpgQuantDraw(arc, view="figures", setup=None, **args):
    return draw(own(arc), view, setup, **args)

import sys
sys.path.insert(0, "lib")
from cpgquant.card import card, own


def cpgQuantCard(arc):
    return card(own(arc))

import sys
sys.path.insert(0, "lib")
from cpgquant.card import example, own


def cpgQuantExample(arc):
    return example(own(arc))

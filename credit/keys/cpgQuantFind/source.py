import sys
sys.path.insert(0, "lib")
from cpgquant.card import search


def cpgQuantFind(words=None, topic=None):
    return search(words, topic)

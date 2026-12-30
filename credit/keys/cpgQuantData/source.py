import sys
sys.path.insert(0, "lib")
from cpgquant.card import query


def cpgQuantData(sql=None, limit=200):
    return query(sql, limit)

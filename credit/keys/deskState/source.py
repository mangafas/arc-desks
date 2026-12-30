import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskState(day=None):
    m = Morning(day)
    return f"Bank invented · companies and prices real · evening of {long_day(m.evening)}"

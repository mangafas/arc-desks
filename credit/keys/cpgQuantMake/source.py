import sys
sys.path.insert(0, "lib")
from cpgquant.views import make, maker


def cpgQuantMake(arc=None, part=None, **said):
    return make(part, **said) if part else maker()

import sys
sys.path.insert(0, "lib")
from cpgquant.views import views


def cpgQuantViews(calculation=None, list=False, changed=None):
    return views(calculation, list, changed)

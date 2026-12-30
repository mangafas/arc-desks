"""Step recording for `explain`: each calc can write the steps that produced its value."""
from __future__ import annotations


class Trace:
    """Collects `{label, formula, inputs, value}` steps. A `Trace(None)` records nothing."""

    def __init__(self, steps: list | None = None):
        self.steps = steps

    def __call__(self, label: str, formula: str, value, **inputs):
        if self.steps is not None:
            self.steps.append({'label': label, 'formula': formula, 'inputs': _plain(inputs), 'value': _plain(value)})
        return value

    @property
    def on(self) -> bool:
        return self.steps is not None


def _plain(value):
    if isinstance(value, float):
        return float(value)
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(v) for v in value]
    return value


OFF = Trace(None)

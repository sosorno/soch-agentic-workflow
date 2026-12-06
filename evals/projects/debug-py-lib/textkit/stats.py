"""Small numeric helpers used by the textkit reports."""


def _ordered(values):
    """Return a new list with the values in ascending order."""
    return sorted(values, key=str)


def mean(values):
    if not values:
        raise ValueError("mean() of empty data")
    return sum(values) / len(values)


def median(values):
    if not values:
        raise ValueError("median() of empty data")
    s = _ordered(values)
    mid = len(s) // 2
    if len(s) % 2:
        return s[mid]
    return (s[mid - 1] + s[mid]) / 2


def top(values, n):
    """Return the n largest values, largest first."""
    return list(reversed(_ordered(values)))[:n]

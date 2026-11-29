"""Helpers shared by the pattern-mining scripts."""
import pandas as pd

_NAMES = {
    1: ["Typical"],
    2: ["Low", "High"],
    3: ["Low", "Medium", "High"],
}


def quantile_bins(series: pd.Series) -> pd.Series:
    """Discretise a skewed numeric column into Low / Medium / High terciles.

    Equal-width bins put nearly every network flow into "Low" because the data is
    heavily skewed, so quantile bins are used instead. When many values are tied the
    number of bins shrinks and the labels shrink with it.
    """
    codes, edges = pd.qcut(series, 3, labels=False, retbins=True, duplicates="drop")
    names = _NAMES[max(1, len(edges) - 1)]
    return codes.map(dict(enumerate(names))).astype("category")

"""Turn a fitted sklearn DecisionTreeClassifier into readable IF ... THEN rules.

Rules are read straight from ``tree_`` (not from export_text, which truncates deep
trees). Repeated tests on the same feature along a path are merged into one range,
so a rule stays logically identical to the tree path, just shorter.
"""
import math

import numpy as np


def _fmt(x: float) -> str:
    if abs(x) >= 1000:
        return f"{x:,.0f}"
    return f"{x:.2f}".rstrip("0").rstrip(".")


def _condition(feature: str, low: float, high: float) -> str:
    if low > -math.inf and high < math.inf:
        return f"{_fmt(low)} < {feature} <= {_fmt(high)}"
    if high < math.inf:
        return f"{feature} <= {_fmt(high)}"
    return f"{feature} > {_fmt(low)}"


def extract_rules(model, feature_names, top_n=5):
    """Return {class_name: [rule, ...]} sorted by how many training samples each rule covers."""
    tree = model.tree_
    classes = model.classes_
    rules = {str(c): [] for c in classes}

    def walk(node, bounds):
        if tree.children_left[node] == -1:  # leaf
            value = tree.value[node][0]
            idx = int(np.argmax(value))
            conditions = [_condition(f, lo, hi) for f, (lo, hi) in bounds.items()]
            rules[str(classes[idx])].append({
                "conditions": conditions,
                "samples": int(tree.n_node_samples[node]),
                "purity": round(float(value[idx] / value.sum()), 4),
            })
            return
        feature = feature_names[tree.feature[node]]
        threshold = float(tree.threshold[node])
        lo, hi = bounds.get(feature, (-math.inf, math.inf))
        walk(tree.children_left[node], {**bounds, feature: (lo, min(hi, threshold))})
        walk(tree.children_right[node], {**bounds, feature: (max(lo, threshold), hi)})

    walk(0, {})
    for cls in rules:
        rules[cls] = sorted(rules[cls], key=lambda r: (-r["samples"], -r["purity"]))[:top_n]
    return rules


def rule_text(rule, cls):
    return "IF " + " AND ".join(rule["conditions"]) + f" THEN {cls}"

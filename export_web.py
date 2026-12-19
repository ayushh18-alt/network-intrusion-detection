"""Export the fitted binary forest for static hosting."""
import json
import shutil
from pathlib import Path

import joblib
import pandas as pd

from core import FEATURES, features


def export_tree(estimator):
    tree = estimator.tree_
    nodes = []
    for i, left in enumerate(tree.children_left):
        if left == -1:
            counts = tree.value[i, 0]
            nodes.append(float(counts[1] / counts.sum()))
        else:
            nodes.append([int(tree.feature[i]), float(tree.threshold[i]), int(left),
                          int(tree.children_right[i])])
    return nodes


model = joblib.load("model.joblib")
assert list(model.feature_names_in_) == FEATURES and list(model.classes_) == [0, 1]
site = Path("docs")
payload = dict(columns=FEATURES, importance=model.feature_importances_.tolist(),
               trees=[export_tree(tree) for tree in model.estimators_])
(site / "forest.json").write_text(json.dumps(payload, separators=(",", ":")))
for filename in ("results.json", "sample.csv"):
    shutil.copyfile(filename, site / filename)
print(model.predict(features(pd.read_csv("sample.csv"))))

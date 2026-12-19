import json
import sys

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler, FunctionTransformer
import numpy as np

from core import FEATURES, features

source = sys.argv[1] if len(sys.argv) > 1 else "https://archive.ics.uci.edu/static/public/942/data.csv"
data = pd.read_csv(source, usecols=FEATURES + ["Attack_type"])
normal = {"Thing_Speak", "MQTT_Publish", "Wipro_bulb"}
assert normal <= set(data.Attack_type) and len(data) == 123117
x = features(data)
y = (~data.Attack_type.isin(normal)).astype(int)
# Keep repeated measurement vectors together, even when their labels disagree.
groups = pd.util.hash_pandas_object(x, index=False)
train, hold = train_test_split(groups.unique(), test_size=.4, random_state=42)
valid, test = train_test_split(hold, test_size=.5, random_state=42)
models = {
    "Logistic regression": make_pipeline(FunctionTransformer(np.log1p), StandardScaler(), LogisticRegression()),
    "Random forest": RandomForestClassifier(n_estimators=48, max_depth=12, min_samples_leaf=3, random_state=42, n_jobs=1),
}


def evaluate(model, group_ids):
    mask = groups.isin(group_ids)
    pred = model.predict(x[mask])
    p, r, f, _ = precision_recall_fscore_support(y[mask], pred, average="binary")
    tn, fp, fn, tp = confusion_matrix(y[mask], pred).ravel().tolist()
    return dict(precision=p, recall=r, F1=f, TN=tn, FP=fp, FN=fn, TP=tp)


validation = {}
for name, model in models.items():
    mask = groups.isin(train)
    model.fit(x[mask], y[mask])
    validation[name] = evaluate(model, valid)
winner = max(models, key=lambda name: validation[name]["F1"])
report = dict(selected=winner, validation=validation, test={n: evaluate(m, test) for n, m in models.items()})
joblib.dump(models[winner], "model.joblib", compress=3)
open("results.json", "w").write(json.dumps(report, indent=2) + "\n")

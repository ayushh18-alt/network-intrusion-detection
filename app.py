import json
from pathlib import Path

import joblib
import pandas as pd
import streamlit as st

from core import features

st.set_page_config(page_title="Flow Review", page_icon="📡", layout="wide")
root = Path(__file__).parent
report = json.loads((root / "results.json").read_text())
st.caption("NETWORK ANALYTICS   /   RT-IoT2022")
st.title("Flow Review")
st.write("Classify recorded IoT network flows as normal or suspicious using six traffic measurements.")
st.caption("Educational offline demonstration • No live monitoring or production security guarantees")
overview, inspect = st.tabs(["Model evaluation", "Classify flows"])
with overview:
    st.subheader("Held-out test performance")
    st.caption(report["selected"] + " · Suspicious traffic is the positive class")
    result = report["test"][report["selected"]]
    for col, key in zip(st.columns(3), ["precision", "recall", "F1"]):
        col.metric(key.capitalize(), f"{result[key]:.2%}")
    left, right = st.columns(2)
    with left:
        st.markdown("#### Classification errors")
        st.bar_chart(pd.Series({"False alarms": result["FP"], "Missed attacks": result["FN"]}, name="Flows"), color="#087e85")
    with right:
        st.markdown("#### Confusion matrix")
        st.table(pd.DataFrame([[result["TN"], result["FP"]], [result["FN"], result["TP"]]], index=["Actual normal", "Actual suspicious"], columns=["Predicted normal", "Predicted suspicious"]))
    st.markdown("#### Model comparison")
    st.dataframe(pd.DataFrame(report["test"]).T)
with inspect:
    st.subheader("Review a batch of flows")
    st.write("Upload a UTF-8 CSV using the sample headers and RT-IoT2022 measurement conventions. Extra columns are ignored.")
    sample = root / "sample.csv"
    st.download_button("Download sample CSV", sample.read_bytes(), "sample.csv")
    upload = st.file_uploader("Flow measurements (up to 5 MB)", type="csv")
    try:
        if upload and upload.size > 5_000_000:
            raise ValueError("Choose a file smaller than 5 MB.")
        x = features(pd.read_csv(upload or sample))
        x["Prediction"] = pd.Series(joblib.load(root / "model.joblib").predict(x)).map({0: "Normal", 1: "Suspicious"})
        st.caption("Uploaded flows" if upload else "Synthetic sample preview")
        st.dataframe(x)
    except (ValueError, UnicodeError) as error:
        st.error(str(error))

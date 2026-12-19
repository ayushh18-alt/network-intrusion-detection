import numpy as np
import pandas as pd

FEATURES = ["flow_duration", "fwd_pkts_tot", "bwd_pkts_tot", "flow_SYN_flag_count", "flow_RST_flag_count", "flow_pkts_payload.max"]


def features(frame):
    missing = set(FEATURES) - set(frame)
    if missing:
        raise ValueError("Missing columns: " + ", ".join(sorted(missing)))
    x = frame[FEATURES].apply(pd.to_numeric, errors="coerce")
    if x.empty or not np.isfinite(x).all().all() or (x < 0).any().any():
        raise ValueError("Supply at least one flow with finite, non-negative numeric measurements.")
    if (x.iloc[:, 1:] % 1 != 0).any().any():
        raise ValueError("Packet counts, flag counts and payload bytes must be whole numbers.")
    return x

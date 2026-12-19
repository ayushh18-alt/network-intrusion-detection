import unittest
import joblib
import pandas as pd
from core import features


class FlowTests(unittest.TestCase):
    def setUp(self):
        self.rows = pd.read_csv("sample.csv")

    def test_reordered_columns(self):
        x = features(self.rows[self.rows.columns[::-1]])
        self.assertEqual(list(x), list(self.rows))
        self.assertEqual(len(joblib.load("model.joblib").predict(x)), len(self.rows))

    def test_missing_column(self):
        with self.assertRaisesRegex(ValueError, "Missing columns"):
            features(self.rows.iloc[:, 1:])

    def test_invalid_counts(self):
        for value in [-1, 1.5, float("inf"), None, "oops"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                features(self.rows.assign(fwd_pkts_tot=value))

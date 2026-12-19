# Flow Review — Network Intrusion Detection Using Machine Learning

[Open the public demo](https://ayushh18-alt.github.io/network-intrusion-detection/) · [Mobile screenshot](docs/mobile.png) · [Sample CSV](docs/sample.csv)

Flow Review classifies recorded IoT network flows in the browser. Try the ten synthetic records, filter suspicious predictions, and download the matching rows. The performance view uses the held-out benchmark independently of your file.

![Flow Review desktop dashboard showing the held-out evaluation and feature importance](docs/desktop.png)

## Architecture

GitHub Pages serves only the static files under docs/. The browser reads a UTF-8 CSV (5 MB, 50,000 flows maximum, one record per line), validates six measurements, converts them to float32 for tree comparisons and averages suspicious-class leaf probabilities across 48 trees. Values above 0.5 are suspicious. Filtering and export run locally. Uploaded records stay on the device.

The Python training script produces model.joblib and results.json. The exporter copies the evaluation and sample and translates the fitted forest into numeric nodes in forest.json. Browser predictions matched Python on all 123,117 source records during conversion testing. This measures implementation agreement. Only the held-out subset measures test performance.

## Run the public interface locally

```sh
python3 -m http.server 8742 --bind 127.0.0.1 --directory docs
```

Open http://127.0.0.1:8742 and select **Try sample demo**. The synthetic sample yields five normal and five suspicious predictions. For your own data use **Analyze CSV**. Keep the sample column names, with nonnegative numeric values and whole numbers for all fields except duration.

## Python setup and optional Streamlit interface

From the project folder, with Python 3.12 installed:

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
streamlit run app.py
```

Open the local address printed by Streamlit. On **Classify flows**, download the synthetic sample and upload it again to demonstrate inference. Each row needs the six numeric columns in sample.csv. These represent flow duration in the source convention, forward and backward packet totals, SYN and RST flag counts and maximum packet payload in bytes. Predictions depend on using the same definitions as the source flow extractor.

## Data and experiment

B. S. Sharmila and Rohini Nagapadma’s [RT-IoT2022 dataset](https://doi.org/10.24432/C5P338) contains 123,117 labeled records from an IoT testbed. Its compact tabular format supports local CPU training. UCI distributes it under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project selects six measurements and maps Thing_Speak, MQTT_Publish and Wipro_bulb to normal and the attack scenarios to suspicious. The raw data is downloaded separately.

```sh
python train.py
python export_web.py
python -m unittest -v
```

The fixed seed is 42. Randomly assign unique measurement vectors to training, validation and test in approximately 60/20/20 proportions. Repeated vectors stay together, so row proportions can differ. Exclude row identifiers, labels and ports from the inputs. The logistic baseline applies log1p and training-set standardization. A depth-limited random forest can learn nonlinear interactions. Select by suspicious-class validation F1, then evaluate the frozen models. Full validation and test metrics are in results.json.

## Interpretation and next experiment

Precision measures how often flagged flows carry an attack label. Recall measures how many labeled attacks were flagged. Accuracy can hide missed attacks or a large number of false alarms when one class dominates. Exact-vector grouping still permits related flows from the same capture across partitions. Device mix and lab scenarios can drive high scores. An independent capture split by device and time would better test transfer. This application scores CSVs offline and has no packet capture or blocking capability.

## Dependencies

Dependencies install separately from PyPI. NumPy, pandas, scikit-learn and joblib use BSD-family licenses. Streamlit uses Apache-2.0. Refer to each installed distribution for its license and bundled notices.

## Reproduced test results

| Model | Precision | Recall | F1 | TN | FP | FN | TP |
|---|---:|---:|---:|---:|---:|---:|---:|
| Logistic regression | 0.9602 | 0.9826 | 0.9713 | 1560 | 1017 | 434 | 24538 |
| Random forest | 0.9940 | 0.9986 | 0.9963 | 2427 | 150 | 34 | 24938 |

Validation selected **Random forest**. See [interview questions and résumé bullets](PORTFOLIO.md).

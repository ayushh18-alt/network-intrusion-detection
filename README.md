# Flow Review — Network Intrusion Detection Using Machine Learning

[Open Flow Review](https://ayushh18-alt.github.io/network-intrusion-detection/) · [Try the workspace](https://ayushh18-alt.github.io/network-intrusion-detection/#analyze) · [View performance](https://ayushh18-alt.github.io/network-intrusion-detection/#performance)

Flow Review is an educational workspace for inspecting recorded IoT traffic in your browser. Step through ten synthetic records on the flow map, then open the workspace to examine the random forest’s predictions.

![Interactive sample map on the desktop homepage](docs/desktop.png)

## Review a batch

Choose **Try the interactive demo** or **Upload CSV**. The chart summarizes the entire batch. Filter the table by prediction, select a record to inspect all six model inputs and packet direction, and use **Export CSV** to save every matching row across all pages.

![Desktop workspace showing the synthetic sample and the six inputs for flow 04](docs/desktop-analysis.png)

On smaller screens, tap a row to expand its details in place. The performance page always shows the separate test set.

[Mobile homepage](docs/mobile.png) · [Mobile row details](docs/mobile-analysis.png) · [Performance screenshot](docs/performance.png) · [Sample CSV](docs/sample.csv)

## Architecture

GitHub Pages serves only the static files under docs/. The browser reads a UTF-8 CSV (5 MB, 50,000 flows maximum, one record per line), validates six measurements, converts them to float32 for tree comparisons and averages suspicious-class leaf probabilities across 48 trees. Values above 0.5 are suspicious. Filtering and export run locally. Uploaded records stay on the device.

The Python training script produces model.joblib and results.json. The exporter copies the evaluation and sample and translates the fitted forest into numeric nodes in forest.json. Browser predictions matched Python on all 123,117 source records during conversion testing. This measures implementation agreement. Only the held-out subset measures test performance.

## Run the public interface locally

```sh
python3 -m http.server 8742 --bind 127.0.0.1 --directory docs
```

Open http://127.0.0.1:8742 and select **Try the interactive demo**. The synthetic sample yields five normal and five suspicious predictions. For your own data use **Upload CSV**. Keep the sample column names, with nonnegative numeric values and whole numbers for all fields except duration.

## Python setup and optional Streamlit interface

From the project folder, with Python 3.12 installed:

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
streamlit run app.py
```

Open the local address printed by Streamlit. On **Classify flows**, download the synthetic sample and upload it again to demonstrate inference. Each row needs the six numeric columns in sample.csv. These represent flow duration in the source convention, forward and backward packet totals, SYN and RST flag counts and maximum packet payload in bytes. Predictions depend on using the same definitions as the source flow extractor.

## Browser regression checks

With the local site running, use the Python environment above in a second terminal. The optional Playwright checks cover navigation, sample results, row inspection, filtering, pagination, downloads, uploads and invalid input on desktop and mobile layouts.

```sh
python -m pip install playwright==1.66.1
python -m playwright install chromium
python check_workspace.py
python check_workspace.py https://ayushh18-alt.github.io/network-intrusion-detection/
```

To use an existing Chromium browser, set FLOW_BROWSER to its executable path and skip the browser download.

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

The website bundles [Inter](docs/inter-license.txt) under the SIL Open Font License 1.1. Python dependencies install separately from PyPI. NumPy, pandas, scikit-learn and joblib use BSD-family licenses. Streamlit uses Apache-2.0. Refer to each installed distribution for its license and bundled notices.

## Reproduced test results

| Model | Precision | Recall | F1 | TN | FP | FN | TP |
|---|---:|---:|---:|---:|---:|---:|---:|
| Logistic regression | 0.9602 | 0.9826 | 0.9713 | 1560 | 1017 | 434 | 24538 |
| Random forest | 0.9940 | 0.9986 | 0.9963 | 2427 | 150 | 34 | 24938 |

The test set contains 24,972 attack records and 2,577 normal records. The selected random forest flagged 150 of the normal records (5.82%) and missed 34 attacks. See [interview questions and résumé bullets](PORTFOLIO.md).

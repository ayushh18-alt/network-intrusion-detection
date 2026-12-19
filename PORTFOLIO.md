## Résumé

- Built an offline Streamlit intrusion-detection demo that validates network-flow CSVs and classifies IoT traffic with scikit-learn.
- Compared logistic regression and a random forest on RT-IoT2022 using disjoint groups of identical measurements and validation F1 for model selection.

## Viva practice

**Why split by feature vector?** Identical measurements occur repeatedly. Keeping them together prevents a classifier from scoring well simply because an exact training example reappeared in testing.

**Why compare these models?** Logistic regression learns a linear boundary in transformed features. A forest can combine packet counts and payload sizes using threshold rules.

**Which mistakes matter?** False positives consume analyst time. False negatives let suspicious traffic pass without review. The operational cost determines the preferred trade-off.

**Would the results transfer to a campus network?** That is untested. I would collect independently labeled flows with permission, match feature definitions, and evaluate on different devices and time periods before making that claim.

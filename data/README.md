# Data

Put the dataset here as `master_dataset.csv`. It is not committed because it is about 140 MB.

The file is the CIC-IDS-2017 dataset (Canadian Institute for Cybersecurity) with all days merged
into one CSV and these columns kept:

```
Destination Port, Flow Duration, Total Fwd Packets, Total Bwd Packets,
Total Length of Fwd Packets, Total Length of Bwd Packets, Flow Bytes/s, Flow Packets/s, Label
```

It contains 2,827,876 flows in 15 classes (BENIGN plus 14 attack types).

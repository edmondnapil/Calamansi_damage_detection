# Web-Based Calamansi Leaf Damage Detection Using Image Classification

**Official technical reference**

| Item | Value |
|---|---|
| Documentation date | 22 November 2026 |
| System described | The implementation and saved artifacts present on this date |
| Purpose | Primary source for the IEEE conference paper |
| Evidence rule | Claims are tied to source code or a named artifact. Each claim is marked **implemented**, **tested and verified**, **partially verified**, or **not verified**. |

This system performs **binary image classification**. An accepted photograph is reported as exactly one of two classes: **Healthy** or **Damaged**. It does not identify a disease, estimate severity, or detect objects with bounding boxes.

No application source file, model weight, dataset manifest, or database file was changed to produce this document.

---

## 1. Project Overview

### 1.1 Title

**Web-Based Calamansi Leaf Damage Detection Using Image Classification**

The title is the FastAPI application title in `backend/main.py` and the signed-in interface title in `frontend/src/components/Layout.tsx`. **Implemented.**

### 1.2 Description and purpose

A signed-in user submits a photograph. The server checks that the file is a readable image, rejects photographs that are too blurred to identify, and rejects photographs that do not pass the calamansi-leaf validation models. A photograph that passes is scored by a MobileNetV2 network. The leaf is reported Healthy only when that network’s probability of Healthy is at least 0.85; otherwise it is reported Damaged. The class, both probabilities, and the image are stored for that user’s history, charts, and CSV export.

### 1.3 Research problem

Separating healthy calamansi leaves from damaged ones by eye depends on the observer and on the photograph. A classifier trained only on calamansi leaves still emits one of the two class names for an unrelated picture, because it has no third output. The implemented system therefore validates the photograph before classification, and it applies an explicit probability rule so that a Healthy report requires P(Healthy) ≥ 0.85.

### 1.4 Intended users

`public.profiles.role` allows two roles (`supabase/migrations/002_auth_profiles.sql`):

- **user** — classifies photographs and reads only that account’s records.
- **admin** — reviews users, detections, and security events, and may suspend or delete a non-administrator account.

The code does not define a further user type such as a farm size or an institution. **Implemented** as these two roles only.

### 1.5 General objective

Provide a web system that records a consistent Healthy or Damaged decision for a calamansi leaf photograph, shows both class probabilities beside the 0.85 rule, and refuses photographs that cannot be verified as calamansi leaves.

### 1.6 Specific objectives supported by the current scope

The following are implemented, not proposed:

1. Accept a photograph from a verified, active account, including a camera capture.
2. Reject unreadable, oversized, blurred, and non-calamansi images without storing a class.
3. Classify an accepted photograph with the deployed MobileNetV2 model and the 0.85 rule.
4. Show the class, both probabilities, and a written explanation.
5. Store the result and support history, summaries, and CSV export.
6. Provide registration, email verification, password recovery, and administrator controls.

### 1.7 Scope and limitations

In scope: binary classification, web upload, camera capture, accounts, per-user records, administrator review, and local deployment of the React interface with FastAPI.

Outside the implemented system: disease names, severity scores, bounding boxes, and classification without a signed-in verified account.

Measured limitations are in Section 15. In particular, nine of 130 held-out test photographs are misclassified under the 0.85 rule, and the leaf check accepts only 76.44% rejection of the iNaturalist other-citrus test collection.

### 1.8 Core detection workflow

Image upload → image decoding → blur check → calamansi-leaf validation (species gate and general gate) → region analysis when the whole photograph fails → MobileNetV2 → 0.85 decision → stored result and on-screen explanation.

**Implemented** in `backend/predict.py` and `POST /api/predict`. The numerical outcomes of this chain on the current test set are in Sections 6 and 8.

### 1.9 Architecture and technologies

The browser runs a React application. FastAPI on Uvicorn performs authentication, file checks, inference, and storage. TensorFlow/Keras serves MobileNetV2. NumPy applies the saved logistic-regression and PCA novelty checks. Supabase supplies PostgreSQL, Auth, and private image storage when configured. SQLite is the fallback detection store when Supabase is not configured.

### 1.10 Status on 22 November 2026

| Item | Status |
|---|---|
| Balanced 1,000-row manifest | **Tested and verified** in `backend/outputs/splits.csv` |
| Held-out test set of 130 photographs unchanged by balancing | **Tested and verified** against `splits_before_balance_20261121_232812.csv` |
| Deployed classifier `mobilenetv2-20261121-1635` | **Tested and verified** in `backend/models/model_metadata.json` |
| Classifier-only test accuracy 0.9308 at the 0.85 rule | **Tested and verified** in `backend/outputs/balanced_evaluation_85.json` |
| Full-pipeline evaluation file dated after that training | **Tested and verified** as a file in `backend/outputs/gate_evaluation.json` |
| Web application features in Sections 9–13 | **Implemented.** A fresh automated-test execution on this date is **not verified**. |

---

## 2. Complete Technology Stack

Versions are taken from `frontend/package.json` and `backend/requirements-lock.txt`. The lock-file header states that those Python versions were verified on 15 October 2026 with Python 3.12.10. They were not re-queried from the interpreter for this document.

| Technology | Version | Role | Where it runs |
|---|---|---|---|
| React | 18.3.1 | Interface | Running web application |
| React DOM | 18.3.1 | Browser rendering | Running web application |
| TypeScript | 5.6.3 | Typed interface source | Frontend build |
| Vite | 5.4.11 | Development server and production bundle | Frontend build |
| Tailwind CSS | 3.4.17 | Layout and theme | Running web application |
| React Router | 6.28.0 | Routes | Running web application |
| Recharts | 2.13.3 | Trend charts | Running web application |
| lucide-react | 0.460.0 | Icons | Running web application |
| Plus Jakarta Sans | `@fontsource/plus-jakarta-sans` ^5.1.1 | Bundled typeface | Running web application |
| Python | 3.12.10, as recorded in the lock-file header | Backend and training | Backend |
| FastAPI | 0.143.0 | HTTP API, application version string `1.0.0` | Running web application |
| Uvicorn | 0.54.0 | ASGI server. Module docstring: `uvicorn main:app --reload --port 8000` | Running web application |
| Pydantic | 2.14.1 | Request bodies | Running web application |
| python-multipart | 0.0.32 | Uploads | Running web application |
| HTTPX | 0.28.1 | Supabase Auth and REST | Running web application |
| python-dotenv | 1.2.4 | Environment configuration | Running web application |
| TensorFlow | 2.19.0 | Training and inference | Running web application and training |
| Keras | 3.15.1 | Model API packaged with that TensorFlow | Running web application and training |
| NumPy | 2.1.3 | Arrays and gate arithmetic | Running web application and training |
| Pillow | 12.3.0 | Decode, resize, sharpness | Running web application and training |
| scikit-learn | 1.9.1 | Logistic regression and PCA while training the gates. Inference uses the saved coefficients and PCA arrays. | Gate training; saved arrays at inference |
| Matplotlib | 3.11.2 | `training_curves.png` and evaluation figures | Training and evaluation scripts |
| Supabase client | 2.32.0 | PostgreSQL and Storage when configured | Running web application |
| pytest | 8.3.4 | Backend tests | Test suite only |

HTML and CSS are produced by React and Tailwind. There is no separate hand-written stylesheet beyond `frontend/src/index.css`, which holds theme tokens and the scan-overlay rules.

PostgreSQL’s server version on the hosted project is **not verified**. The schema that the application expects is the SQL in `supabase/`.

---

## 3. Dataset Documentation

### 3.1 Current manifest

The file the trainer and the 22 November evaluation both use is `backend/outputs/splits.csv`.

Its SHA-256 is `d32a00aa9a176acce61ff075e679aff413d3bb43a7c12118da09ce97e2da1a9b`.  
`balanced_evaluation_85.json` records the same `manifest_sha256`. The evaluation therefore scored this file, not an older manifest. **Tested and verified.**

| Dataset component | Healthy | Damaged | Total | Share of 1,000 |
|---|---:|---:|---:|---:|
| Training | 365 | 355 | 720 | 72.0% |
| Validation | 75 | 75 | 150 | 15.0% |
| Testing | 60 | 70 | 130 | 13.0% |
| **Overall** | **500** | **500** | **1,000** | **100%** |

The overall collection is exactly balanced. The training split is not: it contains 365 Healthy and 355 Damaged photographs. The test split is not: it contains 60 Healthy and 70 Damaged photographs. Only the validation split is equal at 75 and 75, and only the grand total is 500 and 500.

`splits.csv` is identical, row for row, to `backend/outputs/splits_balanced_500.csv`. **Tested and verified.**

### 3.2 How the 1,000-row manifest was obtained

`backend/outputs/balance_500_report.json` (`created_at` 2026-11-21T15:28:12Z, which is 11:28 PM Philippine time on 21 November 2026) records a reduction from the previous manifest to the counts above.

| Removal from the previous manifest | Count |
|---|---:|
| Training, Damaged | 59 |
| Training, Healthy | 2 |
| Validation, Damaged | 10 |
| Testing | 0 |
| **Total rows removed** | **71** |

The previous file `splits_before_balance_20261121_232812.csv` has 1,071 rows. The set difference from the current file is exactly those 71 rows. **Tested and verified.**

The report states `source_images_deleted_or_moved: false` and `test_untouched: true`. Comparison of test rows confirms that every test filepath, label, and split is unchanged. **Tested and verified.**

All 200 cellphone photographs identified by `Messenger_creation`, Android `.trashed-` copies of those files, or `images (` names remain in the current manifest: 85 Healthy and 85 Damaged in training, 15 and 15 in validation, and none in the test split. The 71 removed rows were not from that cellphone set. **Tested and verified.**

### 3.3 A stale dataset report

`backend/outputs/dataset_report.json` was generated at 2026-11-21T10:47:07Z, before balancing. Its `split_counts` still say training 414/367, validation 85/75, and test 70/60. Those numbers describe the pre-balance manifest. They are not the dataset used to train `mobilenetv2-20261121-1635`.

That older report remains the last folder-level inventory. It records 1,438 files seen, 1,288 readable images, 217 Roboflow `_aug` copies excluded from training, 150 images excluded as copies of the Citrus Leaves dataset (Rauf et al., 2019, Mendeley `3f83gxmv57`), zero exact hash duplicates, and a size histogram of the readable files (1,088 at 416×416, 184 at 3024×4032, 12 at 4032×3024, 3 at 480×640, 1 at 480×639). Those figures were **not** recomputed on the 1,000-row manifest. Status of the histogram as a description of the balanced 1,000: **not verified**.

### 3.4 Sources, labels, and organization

`backend/config.py` identifies the studio photographs as the Roboflow export in `train/`, `valid/`, and `test/`. A Roboflow URL is **not verified** in that file.

Class labels in the manifest are the strings `Healthy` and `Damaged`. Columns are `filepath`, `label`, `split`, `group`, and `original_split`.

The 200 cellphone photographs were appended to training and validation before balancing and were retained, as counted above. They are outdoor photographs added by the project operators. A formal capture protocol (camera model, time of day, site) is **not verified** in the manifest.

### 3.5 Inclusion, exclusion, and balancing

| Rule | Evidence |
|---|---|
| Roboflow `_aug` copies are not training rows | Older dataset report: `include_roboflow_aug_in_train: false`. Not re-counted inside the 1,000-row file. |
| 150 non-calamansi citrus copies are excluded | `dataset_exclusions.csv`, cited by the older report |
| Balancing removed 71 manifest rows and did not delete image files | `balance_500_report.json`, confirmed by the file comparison |
| Test split was not edited by that balancing step | Identical test rows before and after |

The balance report also says `cross_split_group_ids_remaining: 1` and warns that the script does not repair an existing group that crosses splits. A recount of the **current** `splits.csv` found **0** group identifiers that appear in more than one split (752 distinct groups). The warning and the current file disagree. The current file is the one hashed by the evaluation. Status of the warning: it describes the balancing run’s input note, not the group structure of the manifest that was evaluated.

### 3.6 Preprocessing and augmentation

Inference and training resize as follows (`model_metadata.json`, `train_model.py`):

1. Apply EXIF orientation.
2. Convert to RGB.
3. Pad a non-square photograph to a square using the median border color (`pad_to_square` in `predict.py`).
4. Resize to 224×224 with bilinear interpolation.
5. Leave pixel values in 0–255. MobileNetV2 rescaling inside the model maps them with scale `1/127.5` and offset `-1`.

On-disk augment copies are not extra photographs. During training, `train_model.py` also builds synthetic variants when `background_augmentation` is true, which it is in the current metadata:

- Training recipe: up to 2 background composites per photograph and up to 600 branch-like clusters.
- Validation recipe: up to 1 composite per photograph and up to 100 clusters.
- The test split is not passed through this step during `train_model.py`.

These variants reuse a leaf that is already in the manifest. They are not newly collected photographs.

### 3.7 Images present during the latest training run

Class weights are computed in `train_one` after the variants have been concatenated. The saved weights are Damaged `1.0117548278757347` and Healthy `0.9885151763740772`. Those weights equal \(n / (2 \times \text{count})\) for:

| Expanded training class | Images |
|---|---:|
| Damaged | 1,191 |
| Healthy | 1,219 |
| **Total** | **2,410** |

Subtracting the 720 original training photographs leaves **1,690** synthetic variants (836 Damaged and 854 Healthy). **Tested and verified** by the weight formula and the stored weights. A line of training stdout that prints “+1690” was **not** found; the count is recovered from the metadata.

| Dataset | Original photographs | Synthetic variants | Images in that phase | Status |
|---|---:|---:|---:|---|
| Training | 720 | 1,690 | 2,410 | **Tested and verified** from class weights |
| Validation | 150 | Not stored | Not stored | Variant count **not verified**. The code allows at most 150 composites plus 100 clusters. |
| Testing | 130 | 0 during `train_model.py` | 130 | **Implemented.** The test loader is not called by training. |

`backend/outputs/training_log.txt` is an older run. It reports 2,423 training images and dates its TensorFlow messages 15 October 2026. It is not the log of `mobilenetv2-20261121-1635`.

---

## 4. MobileNetV2 Architecture and Training

### 4.1 Deployed model

| Item | Value | Status |
|---|---|---|
| Architecture | MobileNetV2 | **Tested and verified** |
| Version | `mobilenetv2-20261121-1635` | **Tested and verified** |
| Weight file | `backend/models/calamansi_mobilenetv2.keras` | Named by the metadata. Byte-level reload of the file was not performed for this document. |
| Metadata | `backend/models/model_metadata.json` | **Tested and verified** |
| `trained_at` | 2026-11-21T16:35:50Z | **Tested and verified** |
| Philippine time | 22 November 2026, 12:35:50 AM (UTC+8) | Conversion of the stored timestamp |
| Parameters | 2,259,265 | **Tested and verified** |
| Training duration | 37.0 minutes | **Tested and verified** |
| Epochs recorded | 30, with `finetune_start_epoch` 15 | **Tested and verified** in `training_history.json` |
| Processor | Not recorded in the metadata | **Not verified.** The 15 October log mentions TensorFlow’s CPU instruction guard, but that log is a different run. |

EfficientNetB0 remains an optional branch in `train_model.py`. The saved `candidates` array contains only MobileNetV2. EfficientNetB0 is not the deployed classifier.

### 4.2 Why this network is the one in service

The training script can build MobileNetV2 or EfficientNetB0 and keep the candidate with the lower validation loss. The run that produced the current metadata trained MobileNetV2 only. The selection reason stored for this deployment is that validation result, not a written comparison against another architecture. MobileNetV2 is a convolutional network initialized from ImageNet and sized for a 224×224 input, which matches the project’s preprocessing. The empirical support for the deployed weights is the held-out evaluation in Section 6, not a claim that every alternative was tried on 22 November 2026.

### 4.3 Training procedure

Implemented in `backend/train_model.py` and matched by the saved history:

1. Load `train` and `val` rows from `splits.csv`. Do not load `test`.
2. Build background composites and branch-like clusters (Section 3.7).
3. Create MobileNetV2 with `weights="imagenet"` and `include_top=False`, global average pooling.
4. Rescale inputs inside the model (`1/127.5`, offset `-1`).
5. Add dropout 0.30 and one dense unit with sigmoid activation, named `p_healthy`.
6. Freeze the backbone. Train the new head with Adam at learning rate 0.001 for 15 epochs. Loss is binary cross-entropy. Class weights are the expanded-set weights in Section 3.7.
7. Unfreeze the top 40 backbone layers. Leave every Batch Normalization layer frozen. The backbone is called with `training=False`, so Batch Normalization stays in inference behavior during fine-tuning as well.
8. Continue with Adam at learning rate 0.00001 for 15 epochs.
9. `EarlyStopping` monitors validation loss, patience 4 in the head stage and 5 in fine-tuning, and restores the best weights. `ReduceLROnPlateau` multiplies the learning rate by 0.3 after 2 epochs without improvement, down to 0.0000001.
10. If fine-tuning’s validation loss is worse than the frozen-head loss, restore the frozen-head weights. The metadata does not say which stage was kept. **Not verified** which stage supplied the saved weights.
11. Save `calamansi_mobilenetv2.keras`, write metadata and `training_history.json`, and write `backend/outputs/training_curves.png`.

Batch size in the script default is 32. The metadata does not store the batch size. Because the completed epoch counts match the defaults, the default is the likely setting, but it is **not independently logged**.

Batch augmentation on the training dataset only, separate from the synthetic backgrounds, is random horizontal and vertical flip, rotation, zoom, translation, brightness, and contrast.

Random seed is 42 (`config.py`).

### 4.4 Training-loop validation metrics

The metadata records the validation metrics of the selected checkpoint:

| Metric | Stored value |
|---|---:|
| Validation loss | 0.1219 |
| Validation accuracy | 0.9404 |
| Validation ROC AUC | 0.9911 |

These numbers come from `model.evaluate` on the validation pipeline used during fitting. That pipeline includes the synthetic validation variants. The compiled accuracy metric is the string `"accuracy"` (`train_model.py`). The compile call does not pass `HEALTHY_MIN_CONFIDENCE` into that metric. In Keras, the binary accuracy inferred for a sigmoid uses a decision point of one half, not 0.85.

Therefore **0.9404 is the training-selection accuracy. It is not the accuracy of the 0.85 application rule, and it is not the accuracy on the 150 original validation photographs.**

The 0.85-rule scores on the original photographs are in Section 6. On the 150 original validation photographs that score is 0.9667. Authors should not cite 94.04% as the deployed-rule validation accuracy.

Loss and AUC do not use the class cutoff. The stored validation loss 0.1219 and validation AUC 0.9911 describe the checkpoint that was selected. They still differ from the held-out test AUC of 0.9848 because they are measured on a different image set.

---

## 5. Classification Decision Threshold

### 5.1 Production rule

`HEALTHY_MIN_CONFIDENCE` defaults to **0.85** in `backend/config.py`. `Predictor.decide` in `backend/predict.py` implements:

- if P(Healthy) ≥ 0.85, report **Healthy**, and store confidence = P(Healthy);
- if P(Healthy) < 0.85, report **Damaged**, and store confidence = 1 − P(Healthy).

The current `model_metadata.json` field `threshold` is also **0.85**, because `train_model.py` now writes `float(HEALTHY_MIN_CONFIDENCE)` into that field. Live decisions read `HEALTHY_MIN_CONFIDENCE`, not a separate hardcoded cutoff.

There is no stored experiment in the current artifacts that shows 0.85 was chosen by sweeping cutoffs for maximum F1 or accuracy. The value is the configured operating rule. It should be described as the system’s decision rule, not as a proven optimum.

### 5.2 Probabilities and the rule

The sigmoid unit is P(Healthy). P(Damaged) = 1 − P(Healthy). The two probabilities sum to 1. The rule does not pick whichever probability is larger. A photograph with P(Healthy) = 0.80 is reported Damaged, and the stored confidence of that Damaged decision is 0.20.

A low Healthy probability does not name a disease and does not estimate how severe the damage is. The interface says so. For a Damaged result, `Detector.tsx` states that the Healthy prediction did not reach the required threshold and asks the user to inspect the leaf for spots, yellowing, or other damage. It does not name a pathogen.

### 5.3 What “confidence” means on screen

The result card shows the Healthy score prominently, the text “Needs 85%”, and both score bars, with a mark on the Healthy bar at 85% (`frontend/src/components/Detector.tsx`). The number next to the class is not a second model. It is P(Healthy).

`low_confidence` is true when the confidence of the **reported** class is below 0.70 (`LOW_CONFIDENCE_THRESHOLD` in `backend/main.py`). A Healthy decision already requires confidence of at least 0.85, so a Healthy result is not marked low-confidence. A Damaged result is low-confidence when P(Damaged) < 0.70, that is, when P(Healthy) is still above 0.30.

### 5.4 This rule is not the leaf-gate cutoff

The gates use their own cutoffs (Section 7), all far from 0.85. Those cutoffs decide whether a photograph is accepted as a calamansi leaf. The 0.85 rule runs only after acceptance, and only on P(Healthy).

---

## 6. Latest Classifier Evaluation

### 6.1 Source

`backend/outputs/balanced_evaluation_85.json`

| Field | Value |
|---|---|
| `created_at` | 2026-11-21T16:39:44Z (22 November 2026, 12:39:44 AM Philippine time) |
| `model_version` | `mobilenetv2-20261121-1635` |
| `threshold` | 0.85 |
| `evaluation_scope` | Healthy/Damaged classifier only. Leaf validation was not applied. |
| Manifest hash | Matches the current `splits.csv` |

Status: **tested and verified** as a saved evaluation of this model and this manifest. The generating script is not named inside the JSON. The file’s scope line is explicit that the leaf gates were off.

### 6.2 Held-out test result

This is the primary result for the paper.

| Metric | Result |
|---|---:|
| Test photographs | 130 |
| Correct | 121 |
| Incorrect | 9 |
| Accuracy | 0.9308 (93.08%) |
| Macro F1-score | 0.9296 |
| ROC AUC | 0.9848 |
| Decision rule | P(Healthy) ≥ 0.85 |

Rows are the actual class. Columns are the predicted class. Order is Damaged, then Healthy.

| Actual \ Predicted | Damaged | Healthy |
|---|---:|---:|
| Damaged | 69 | 1 |
| Healthy | 8 | 52 |

Class scores stored in the same file:

| Class | Precision | Recall | F1-score | Support |
|---|---:|---:|---:|---:|
| Damaged | 0.8961 | 0.9857 | 0.9388 | 70 |
| Healthy | 0.9811 | 0.8667 | 0.9204 | 60 |

The arithmetic agrees with the matrix. Damaged precision is \(69 / (69 + 8) = 69/77 = 0.8961\). Healthy precision is \(52 / (52 + 1) = 52/53 = 0.9811\). Damaged recall is \(69/70 = 0.9857\). Healthy recall is \(52/60 = 0.8667\).

### 6.3 Definitions

For a chosen class, with \(TP\) true reports of that class, \(FP\) wrong reports of that class, and \(FN\) missed members of that class:

\[
\text{Accuracy} = \frac{\text{correct}}{N} = \frac{121}{130} = 0.9308
\]

\[
\text{Precision} = \frac{TP}{TP + FP}, \qquad
\text{Recall} = \frac{TP}{TP + FN}, \qquad
F_1 = \frac{2 \cdot \text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}
\]

Macro F1 is the unweighted mean of the two class F1-scores: \((0.9388 + 0.9204) / 2 = 0.9296\).

ROC AUC summarizes how well P(Healthy) ranks healthy photographs above damaged photographs across cutoffs. It is not itself a cutoff. The test AUC is 0.9848.

Using Damaged as the condition of interest, the single damaged leaf called Healthy is one false Healthy report, and the eight healthy leaves called Damaged are eight false Damaged reports. The error pattern is the same shape as a strict Healthy cutoff: damaged leaves are rarely called Healthy (recall 0.9857), while 8 of 60 healthy leaves miss the 0.85 bar (recall 0.8667).

### 6.4 Same rule on the original training and validation photographs

These rows are also in `balanced_evaluation_85.json`. They are not the test result. The training score is on the 720 original training photographs, not on the 2,410 expanded images. The validation score is the 0.85 rule on the 150 original validation photographs, which is the appropriate companion to the test table. It is not the 0.9404 training-loop accuracy.

| Split | n | Accuracy | Macro F1 | ROC AUC |
|---|---:|---:|---:|---:|
| Training photographs | 720 | 0.9250 | 0.9249 | 0.9928 |
| Validation photographs | 150 | 0.9667 | 0.9667 | 0.9938 |
| Test photographs | 130 | 0.9308 | 0.9296 | 0.9848 |

Validation confusion matrix, same orientation: 73 damaged called Damaged, 2 damaged called Healthy, 3 healthy called Damaged, 72 healthy called Healthy.

### 6.5 Historical comparison with the previous classifier

The previous scores are not results of `mobilenetv2-20261121-1635`. They are stored in `backend/outputs/field_retrain_eval.json` under `test_0.85` (accuracy 0.8769, 114 of 130 correct, macro F1 0.8726, ROC AUC 0.9905). That file does not store a version string. Its AUC matches `evaluation_metrics.json` for version `mobilenetv2-20261121-1141`, which is the classifier the current weight file replaced. The association is **partially verified**: the AUC match and the earlier evaluation support it; the JSON itself has no version field.

| Metric | Previous recorded 0.85-rule test | Current model |
|---|---:|---:|
| Test accuracy | 0.8769 | 0.9308 |
| Correct predictions | 114 / 130 | 121 / 130 |
| Macro F1-score | 0.8726 | 0.9296 |
| ROC AUC | 0.9905 | 0.9848 |

The accuracy change is \(0.9308 - 0.8769 = 0.0539\), which is **5.39 percentage points**. Macro F1 also rises. ROC AUC falls from 0.9905 to 0.9848. Accuracy and F1 improved at the operating rule; the ranking measure did not. The paper should not describe the new model as better on every reported measure.

The previous confusion matrix in that file is 69, 1, 15, 45. The current matrix is 69, 1, 8, 52. The single damaged leaf called Healthy remains one case. Healthy leaves called Damaged fall from 15 to 8.

`evaluation_metrics.json` still describes `mobilenetv2-20261121-1141` and a threshold field of a different operating point. It is not the current model’s result table.

---

## 7. Calamansi Leaf Validation

### 7.1 Order of checks

Implemented in `predict_image` (`backend/predict.py`):

1. **Decoding.** `POST /api/predict` accepts JPEG, PNG, and WEBP, including MPO, up to 5 MB, and requires Pillow to open the bytes.
2. **Blur.** Laplacian variance on a grayscale image whose long side is at most 512. If the score is below **8.158**, the photograph is rejected as too blurred. No class is assigned.
3. **Whole photograph.** The species gate and the general gate both run. Acceptance requires both.
4. **Regions, only if the whole photograph fails.** Overlapping squares at one half and at 70% of the short side, step equal to half the window, at most 16 windows. Windows smaller than 224 pixels are skipped. At least 2 windows must pass, and the passing share must be at least 0.20.
5. **Classification.** Accepted regions are averaged with weights equal to the gate score, then `decide` applies 0.85.
6. **Rejection text.** “Invalid Image: This image could not be verified as a calamansi leaf. Please upload a clear photo of a calamansi leaf.” HTTP 422. No database row.

If the gate files are missing, `LeafGate` raises `ModelNotAvailableError`. The API then cannot classify. There is no path that skips a missing gate and still returns Healthy or Damaged. **Implemented.**

### 7.2 Both gates are active in the application

`Predictor()` sets `require_gate=True` and constructs `CombinedGate()`. `CombinedGate` loads the general gate whenever `leaf_gate_general.npz`, `leaf_gate_general_extractor.keras`, and `leaf_gate_general_cnn.keras` exist. Those files are present. A photograph must pass the species gate and the general gate (`check_batch` keeps a failure from either side).

`evaluate_gate.py` calls `Predictor()` with no argument, so the script that wrote `gate_evaluation.json` uses that same object. The JSON text describes “stage 1” and “stage 2”; it does not contain a separate Boolean named “both gates.” The dual-gate behavior is established by the code path, not by a field inside the JSON. Status of “both gates were used for the 22 November file”: **partially verified** through the writer code and the presence of both model families, and **tested** in the sense that the file was produced by that script’s output path. The file does not itself name the two prefixes.

### 7.3 Species gate

Files: `backend/models/leaf_gate.npz`, `leaf_gate_extractor.keras`, `leaf_gate_cnn.keras`.  
Threshold record `leaf_gate.json` updated 2026-10-19T05:04:48Z. The November classifier retraining did not change this timestamp.

| Check | Cutoff | Role |
|---|---:|---|
| Logistic regression on the 1,280-dimensional L2-normalized MobileNetV2 descriptor | probability ≥ 0.0931541696190834 (reported 0.0932) | Supervised calamansi-versus-other score |
| PCA (128 components) and nearest exemplar among 5,757 stored vectors | distance ≤ 0.6270126104354858 | Rejects descriptors far from every stored calamansi exemplar |
| Fine-tuned MobileNetV2, sigmoid | probability ≥ 0.06829345226287842 (reported 0.0683) | Second supervised leaf score |

The logistic-regression and PCA objects are the arrays inside the `.npz` file. They are not a Healthy/Damaged model. PCA is unsupervised and is used only to compute the distance.

The species-gate training description in `leaf_gate.json` names lemon leaves and orange leaves among the negatives used when that gate was trained.

### 7.4 General gate

Files: `leaf_gate_general.npz`, `leaf_gate_general_extractor.keras`, `leaf_gate_general_cnn.keras`.  
`leaf_gate.json` dates this gate’s training description to 18 October 2026 and lists other citrus, plants, flowers, objects, people, and blank images among its negatives.

| Check | Cutoff |
|---|---:|
| Logistic-regression probability | ≥ 0.11405373364686966 (reported 0.1141) |
| Novelty distance | ≤ 0.6270126104354858 |
| CNN probability | ≥ 0.08119405061006546 (reported 0.0812) |

Its PCA array is also 128 × 1,280, and its exemplar bank is also 5,757 × 128. Those shapes were read from the current `.npz` files.

### 7.5 What each failure means

Novelty above the distance cutoff produces the reason “too different from every calamansi leaf the model was trained on.” Any other failed probability check produces “does not look like a calamansi leaf.” Blur uses its own reason and is decided before either gate.

Gate CNN epoch counts and parameter counts are **not verified**. `leaf_gate.json` does not store them. The trainer defaults are 4 head epochs and 8 fine-tuning epochs (`train_gate.py`). Those defaults are not proof of the completed run.

---

## 8. Latest Full-Pipeline Evaluation

### 8.1 Source

`backend/outputs/gate_evaluation.json`, `generated_at` 2026-11-21T17:11:58Z (22 November 2026, 1:11:58 AM Philippine time). This is after `trained_at` 16:35:50Z of the current classifier. The writer loads `Predictor()`, which loads the model named by the current metadata. The JSON does not repeat the version string. Status of the link to `mobilenetv2-20261121-1635`: **partially verified** by time order and by the code that chooses the model, and supported by the classification rate matching Section 6 exactly.

A backup of the older gate report, `gate_evaluation_backup_20261122_010408.json`, is the 19 October 2026 report. Its calamansi acceptance rates match the new file. Its `accepted_and_correctly_classified` value does not: the old file has 0.9692 and the new file has 0.9308. That is the expected pattern when the gates are unchanged and the condition classifier changes, and when every test photograph is accepted: the end-to-end accuracy then equals the classifier-only accuracy.

### 8.2 Calamansi test photographs

| Metric | Result | What it measures |
|---|---:|---|
| Test photographs | 130 | Held-out calamansi manifest |
| Acceptance, all | 1.000 | Gate decision, not class correctness |
| Acceptance, Healthy | 1.000 | Gate decision |
| Acceptance, Damaged | 1.000 | Gate decision |
| Accepted and correctly classified | 0.9308 | End-to-end class accuracy |
| Photographs on new backgrounds | 260 | Synthetic composites of test leaves |
| Acceptance on those backgrounds | 0.8692 | Acceptance only |
| Branch-like clusters | 200 | Synthetic clusters of test leaves |
| Acceptance of those clusters | 0.995 | Acceptance only |

The 100% acceptance rate does not mean that all 130 labels were correct. None of the 130 was rejected, so the end-to-end accuracy equals the classifier-only accuracy: 121 correct and 9 incorrect, which is 0.9308. **Tested and verified** by the equality of the two saved rates and by the acceptance value 1.0.

The 86.92% and 99.50% figures are acceptance rates. The report does not store how many of those accepted synthetic images received the right Healthy or Damaged label. They are not field accuracy. The same acceptance rates appear in the 19 October backup, which is consistent with a gate that was not replaced.

`evaluate_gate.py` builds the 260 and 200 images by calling `background_variants` on the test photographs. They are rearranged copies of test leaves, not a new collection of outdoor photographs.

### 8.3 Rejection of non-calamansi images

Rates are the values stored in the JSON, not one-decimal rounding.

| Category | n | Rejection rate | Accepted through regions |
|---|---:|---:|---:|
| Other citrus leaves | 87 | 0.9885 | 0 |
| Citrus fruits | 19 | 1.0000 | 0 |
| PlantVillage citrus leaves | 73 | 1.0000 | 0 |
| Other plant leaves | 463 | 0.9870 | 0 |
| Flowers | 97 | 0.9794 | 1 |
| Everyday objects | 141 | 0.9858 | 0 |
| Caltech objects | 174 | 0.9770 | 0 |
| People | 118 | 0.9915 | 0 |
| Lemon leaves | 124 | 0.9758 | 1 |
| Orange leaves (HLB set) | 66 | 0.9697 | 0 |
| iNaturalist other citrus | 505 | 0.7644 | 39 |
| Empty backgrounds | 270 | 0.9889 | 0 |

These rates are numerically the same as the 19 October backup at the printed precision. That does not make the 22 November file a copy of the classification result: the correctly-classified rate changed. It does mean the negative-rejection experiment did not show a change in the gates.

### 8.4 Other citrus

Rejection of packaged lemon, orange, and other citrus-leaf sets is about 0.97 to 1.00. Rejection of the 505 iNaturalist other-citrus photographs is **0.7644**. About one in four of those photographs was accepted, 39 of the acceptances through region analysis. The system does not have 100% species identification accuracy. Related citrus remains the main negative class that the gates fail to refuse.

Blur-specific rates from `species_evaluation_final.json` (19 October 2026) are an older species-gate measurement: 40 blurred calamansi photographs were all rejected in that file. That file was not regenerated on 22 November 2026. Its class-correctness fields belong to the classifier of that date and are not current class scores. The blur cutoff 8.158 is still the configured cutoff.

---

## 9. System Functionality Inventory

Status **implemented** means the route and handler exist in the current source. Status **tested and verified** is reserved for behavior confirmed by a saved execution record. No pytest result log dated 22 November 2026 was found, so the interface rows stay at **implemented** unless an evaluation artifact covers them.

### 9.1 Public interface

| Feature | Role | Frontend | Backend | Detail | Status |
|---|---|---|---|---|---|
| Landing page | Public | `frontend/src/pages/Landing.tsx`, route `/` | None | Project explanation, scan overlay on photographs | Implemented |
| Login | Public | `AuthPages.tsx`, `/login` | `POST /api/auth/login` | Generic failure text | Implemented |
| Registration | Public | `/register` | `POST /api/auth/register` | Name, username, email, password | Implemented |
| Email verification | Public | `/verify-email` | `POST /api/auth/verify-email`, `POST /api/auth/resend-code` | One-time code, cooldown, hourly cap | Implemented |
| Forgot password | Public | `/forgot-password` | `POST /api/auth/forgot-password` | Does not reveal whether the email exists | Implemented |
| Password reset | Public | `/reset-password` | `POST /api/auth/reset-password` | Revokes sessions | Implemented |
| Light and dark theme | Public and signed-in | `frontend/src/lib/theme.tsx` | None | Class `dark` on `<html>`, stored in `localStorage` | Implemented |
| Authentication panel | Public | `AuthShell.tsx` `LeafStage` | None | Decorative motion on large screens | Implemented |

### 9.2 Signed-in user

| Feature | Role | Frontend | Backend | Detail | Status |
|---|---|---|---|---|---|
| Dashboard | User | `pages/Dashboard.tsx`, `/app` | `GET /api/stats` | Totals, period change, latest result, chart | Implemented |
| Upload | User | `components/Detector.tsx`, `/app/detect` | `POST /api/predict` | Drag-and-drop and file picker, 5 MB | Implemented |
| Camera | User | `Detector.tsx` | Same predict route | `getUserMedia`, JPEG quality 0.92, black frames refused | Implemented |
| Preview | User | `Detector.tsx` | None | Local preview before submit | Implemented |
| Leaf validation and class | User | Result card | `predict.py` | Gates, then 0.85 rule | Implemented; metrics in Sections 6 and 8 |
| Scores and explanation | User | `Detector.tsx`, `DetectionDetail.tsx` | Response fields | Healthy score, both bars, threshold sentence | Implemented |
| History | User | `pages/Logs.tsx`, `/app/logs` | `GET /api/detections` | Search, class, dates, pagination; own rows only | Implemented |
| Detail | User | `/app/logs/:id` | `GET /api/detections/{id}` | Another user’s id returns 404 | Implemented |
| Reports and charts | User | `pages/Reports.tsx` | `GET /api/reports` | Default 7 days, maximum one year | Implemented |
| CSV export | User | Reports page | `GET /api/reports/export` | Class, both probabilities, filename, model version | Implemented |
| Settings | User | `pages/Settings.tsx` | `GET /api/auth/me`, `GET /api/model`, `GET /api/health` | Account, preferences, model panel, system status | Implemented |
| Password change | User | `ChangePasswordForm.tsx` | `POST /api/auth/change-password` | Other sessions signed out | Implemented |
| Own security activity | User | `pages/MyActivity.tsx` | `GET /api/auth/activity` | Own audit events | Implemented |
| Toasts and dialogs | User | `components/Feedback.tsx` | None | Notification components exist | Implemented |

Preferences for chart length and page size are stored in the browser (`frontend/src/lib/format.ts`), not in the database.

The model panel reads `GET /api/model`, which returns `evaluation_metrics.json` when that file exists. That file still describes the previous classifier. The panel is therefore **implemented**, and the numbers it will show until that file is replaced are **not** the Section 6 results. This is a display discrepancy, not a change in `decide`.

### 9.3 Administrator

| Feature | Role | Frontend | Backend | Detail | Status |
|---|---|---|---|---|---|
| Admin home | Admin | `pages/admin/Overview.tsx`, `/admin` | `GET /api/admin/overview` | Account and detection counts, chart | Implemented |
| User search and edit | Admin | `pages/admin/Users.tsx` | `GET/PATCH /api/admin/users` | Name and username | Implemented |
| Suspend | Admin | Users page | `PATCH` with `account_status` | Also sets an Auth ban. Cannot suspend self. | Implemented |
| Delete | Admin | Users page | `DELETE /api/admin/users/{id}` | Refuses to delete an administrator | Implemented |
| Role changes | Admin | Not in the API body | SQL comment in migration 002 | `UserUpdate` has no role field | Not implemented in the application |
| All detections | Admin | `pages/admin/Detections.tsx` | `GET /api/admin/detections` | Review. No endpoint edits a stored class. | Implemented |
| Security log | Admin | `pages/admin/Activity.tsx` | `GET /api/admin/activity` | Filters. Email and IP stored as keyed hashes. | Implemented |
| Admin settings | Admin | `pages/admin/Account.tsx` | Auth routes | Account maintenance | Implemented |

---

## 10. User Interface

### 10.1 Visual system

Light-mode tokens in `frontend/src/index.css` are background `#F8FAF7` (`--mint-50`), white cards (`--surface`), primary text `#1A2E22`, secondary text `#475569`, primary green `#166534`, and borders `#D6E3DA`. Dark mode replaces those variables under the `.dark` class. The theme control is `ThemeToggle`. Until the user chooses, the operating-system preference is followed.

Layout uses a 232-pixel side column from the `lg` breakpoint upward and a drawer below that width (`Layout.tsx`, `AdminLayout.tsx`). **Implemented.** A recorded pass on specific phone and tablet sizes is **not verified**.

### 10.2 Motion

`.scan-hud` in `index.css` draws a moving band and corner marks on landing and authentication photographs. `LeafStage` follows the pointer on large screens. `prefers-reduced-motion: reduce` is handled. These effects are decorative. They are not the inference scan. The real classification starts when the user submits a file and `POST /api/predict` returns. A separate spinner covers that wait.

### 10.3 Detection and results

The detector shows the chosen image, a camera control, and validation errors. The result card separates the class name from the two probabilities, marks 85% on the Healthy bar, and uses the threshold sentences in Section 5. Damaged results add an inspection sentence. A low-confidence Damaged result, or a result built from several regions, adds a request for a clearer photograph.

Charts use Recharts (`TrendChart.tsx`). Healthy is drawn in green and Damaged in the amber series color. The chart plots stored daily counts. It does not recompute the model.

### 10.4 Accessibility present in source

Focus outline uses the theme focus color. Several icon buttons set `aria-label`. A completed WCAG audit is **not verified**.

---

## 11. API Architecture

Authentication cookies are required on routes marked “session.” Administrator routes also require `profiles.role = admin` and an active account. Unsafe methods require the CSRF header (Section 13).

### 11.1 Prediction, records, and reports

| Method and path | Auth | Input | Success behavior | Errors |
|---|---|---|---|---|
| `GET /api/health` | No | None | Model loaded flag, upload limit, timezone | 200 with status fields |
| `POST /api/predict` | Session | Multipart image | 201 and the stored detection, plus `low_confidence`, `healthy_min_confidence`, `analysis` | 413 size, 415 type, 422 corrupt or not a leaf, 502 if the class was computed but the insert failed |
| `GET /api/detections` | Session | `search`, `predicted_class`, `date_from`, `date_to`, `page`, `page_size` | Own rows, or all rows for an administrator through the owner filter | 400 if the date order is reversed |
| `GET /api/detections/{id}` | Session | UUID | One row if the caller may see it | 404 otherwise |
| `GET /api/stats` | Session | `days` from 1 to 365 | Totals and period comparison | Session errors |
| `GET /api/reports` | Session | Optional dates | Counts, mean confidence, low-confidence count, daily series | 400 if the range exceeds one year |
| `GET /api/reports/export` | Session | Dates and optional class | CSV attachment | Same date rules |
| `GET /api/model` | No | None | Metadata, `evaluation_metrics.json`, dataset summary, gate report | Missing files become null sections |
| `GET /api/images/{path}` | Session | Path | Local-fallback image bytes | 404 when the path is not that user’s object |

### 11.2 Authentication

Prefix `/api/auth` in `backend/auth.py`.

| Method and path | Auth | Role |
|---|---|---|
| `GET /csrf` | Cookie issued | CSRF token cookie |
| `POST /register` | No | Create an unverified account |
| `POST /verify-email` | Code | Confirm the email and start a session |
| `POST /resend-code` | No | Another verification code, subject to limits |
| `POST /login` | No | Session cookies |
| `POST /refresh` | Refresh cookie | New access token |
| `POST /logout` | Session | Clear cookies |
| `GET /activity` | Session | Own audit events |
| `GET /me` | Session | Profile |
| `POST /change-password` | Session | Change password |
| `POST /forgot-password` | No | Send a reset code |
| `POST /reset-password` | Code | Set a new password |

### 11.3 Administration

Prefix `/api/admin`.

| Method and path | Role |
|---|---|
| `GET /overview` | Counts for the admin home |
| `GET /users` | Search and filters |
| `GET /users/{user_id}` | One account and recent detections |
| `PATCH /users/{user_id}` | Name, username, or `active` / `suspended` |
| `DELETE /users/{user_id}` | Delete a non-administrator |
| `GET /detections` | Cross-user detection search |
| `GET /activity` | Security log search |

`CORSMiddleware` allows origins from `CORS_ORIGINS`, defaulting to `http://localhost:5173` and `http://127.0.0.1:5173`. Allowed methods are GET, POST, and PATCH. Allowed headers are `Content-Type` and `X-CSRF-Token`. Credentials are allowed. DELETE is not in the CORS method list. A browser on the Vite origin must cross that list; the same-origin deployment on port 8000 does not. **Implemented** as this configuration.

---

## 12. Database and Integration

### 12.1 Production tables

Defined in `supabase/schema.sql` and `supabase/migrations/002_auth_profiles.sql`. Migration `003_healthy_85_rule.sql` updates older Healthy rows whose stored P(Healthy) is below 0.85 so the stored class becomes Damaged. It does not change `prob_healthy` or `prob_damaged`.

**`public.detection_logs`.** UUID primary key; `predicted_class` constrained to Healthy or Damaged; `confidence`; `prob_healthy`; `prob_damaged`; `image_path`; `original_filename`; `model_version`; `created_at`; `user_id` referencing `auth.users` with `ON DELETE SET NULL`.

**`public.profiles`.** Primary key equals `auth.users.id`. Fields: `full_name`, `username`, `role` (`user` or `admin`), `account_status` (`active` or `suspended`), `email_verified_at`. A trigger creates the row at signup with role `user`. Another trigger blocks a non-server change of role, status, or verification.

**`public.security_audit_logs`.** Identity primary key, optional `user_id`, `event_type`, `event_status`, `email_hash`, `ip_hash`, `metadata`, `created_at`.

Email addresses, password hashes, and one-time codes stay in Supabase Auth. The SQL file says the project does not duplicate them in application tables.

### 12.2 Storage

Bucket `leaf-images` is private, 5 MB, JPEG/PNG/WEBP. The service role uploads. The browser receives signed URLs valid for 3,600 seconds (`SIGNED_URL_SECONDS`).

### 12.3 Local fallback

If `DB_BACKEND=local`, or if `DB_BACKEND=auto` and Supabase is unset, `LocalRepository` uses `backend/data/local_detections.db` and `backend/data/uploads`. The SQLite table mirrors the detection columns, including `user_id`. It applies the same 0.85 class correction to older rows. Account routes respond that accounts are unavailable when Supabase Auth is not configured. SQLite is described in `storage.py` as not the production store. **Implemented.**

### 12.4 Retention and deletion

Deleting a user is implemented for non-administrators (`admin.py`). `detection_logs.user_id` is `ON DELETE SET NULL`, so the SQL as written keeps the detection row and clears the owner. Image-object deletion policy beyond that foreign key is **not verified** from an executed deletion log. Suspended accounts are banned in Auth (`ban_duration` set by the admin handler) and rejected on the next authenticated request.

Reports read stored rows. They do not run the neural network again.

### 12.5 Row Level Security as written

| Table | Policy in the SQL files |
|---|---|
| `detection_logs` | RLS on. `anon` revoked. `authenticated` may select own rows, or all rows when `is_admin()`. Application inserts use the service role. |
| `profiles` | RLS on. Select own row, or all rows for an active admin. Update own name and username only. |
| `security_audit_logs` | RLS on. No policy for `anon` or `authenticated`. |

Whether the hosted project currently matches these files was not checked in the Supabase console. Status of the live database: **not verified**. Status of the repository SQL: **implemented**.

---

## 13. System Security

| Control | Implementation | Execution on 22 November 2026 |
|---|---|---|
| Registration checks | Email pattern, username pattern, duplicate checks | Not re-executed |
| Password rules | 8–72 characters, lower, upper, digit, symbol; must not contain the email local-part or username when those have at least 4 characters | Not re-executed |
| Password storage | Supabase Auth stores the hash. The FastAPI code does not implement its own hash. | Implemented as a delegation |
| Email code | Verify and reset codes through Auth. Limits: 60 seconds between sends, 5 sends an hour, 5 wrong attempts | Not re-executed |
| Login lockout | 5 failures for an email lock for 15 minutes; 30 failures from one IP in 15 minutes also lock | Not re-executed |
| Session cookies | `cl_at` HttpOnly, SameSite Lax; `cl_rt` HttpOnly, SameSite Strict, path `/api/auth`, default 7 days; `cl_csrf` readable and required as `X-CSRF-Token` | Implemented |
| Secure cookie flag | Off unless `AUTH_COOKIE_SECURE` is true | Implemented default for local HTTP |
| CSRF | Middleware rejects unsafe methods without the token | Implemented |
| Roles | `admin_user` and `RequireAdmin` | Implemented |
| Suspension and deletion | Section 12.4 | Implemented |
| Upload checks | Type, Pillow format, size, decode | Implemented |
| Class integrity | The client cannot submit a class. The server computes it. | Implemented |
| Audit log | Events stored with keyed hashes, not raw email or IP. Writers are not supposed to store passwords or codes. | Implemented |
| RLS and private bucket | Section 12 | Written in SQL; live project **not verified** |
| Secrets | Service-role key remains in server environment. It is not copied into this document. Client errors are stripped of that key. | Implemented |

CORS is the configuration in Section 11. It is not a general rate limit. The limits that exist are the login, code, and resend limits above.

Automated tests that describe these controls exist in `backend/tests/test_auth.py` and `backend/tests/test_admin.py`. Their last successful run is **not verified**.

---

## 14. Testing and Quality Assurance

| Question | Evidence | Status |
|---|---|---|
| Training completed | Metadata, 30-epoch history, 37.0 minutes, version `mobilenetv2-20261121-1635` | **Tested and verified** |
| Classifier at the 0.85 rule | `balanced_evaluation_85.json`, manifest hash matches | **Tested and verified** |
| Full pipeline on the 130 test photographs | `gate_evaluation.json`, acceptance 1.0 and correct rate 0.9308 | **Tested and verified** as saved output. Model version inside that file is **partially verified**. |
| Non-calamansi rejection | Same gate file, Section 8.3 | **Tested and verified** as saved rates |
| Synthetic background and cluster acceptance | Same file, 0.8692 of 260 and 0.995 of 200 | **Tested and verified** as acceptance, not as class accuracy |
| Upload, auth, and admin automated tests | `backend/tests/test_api.py`, `test_auth.py`, `test_admin.py` | **Implemented.** A result log for 22 November 2026 is **not verified**. |
| Frontend automated tests | No test script in `frontend/package.json` | **Not verified.** None is defined. |
| Responsive layout and both themes | Source uses breakpoints and theme tokens | **Implemented.** A recorded device session is **not verified**. |
| Real outdoor end-to-end rate for this classifier | Not present as a new field evaluation of the 1,000-row model | **Not verified.** The 30-photograph field file from the previous model must not be cited as this model’s field accuracy. |

`backend/tests/test_api.py` includes a test named for the 85% rule, a blurred-leaf case, a lemon-leaf case, and upload rejection. Those names show the intended checks. They are not a substitute for a passed run.

---

## 15. Limitations and Research Implications

Measured evidence and assumptions are separated here.

1. **Nine test errors.** Under the 0.85 rule, 1 of 70 damaged test photographs was called Healthy and 8 of 60 healthy test photographs were called Damaged. Accuracy is 0.9308. The dominant error is a healthy leaf missing the Healthy bar.

2. **The cutoff is strict by design, and it was not shown to be optimal.** No cutoff sweep is stored with this model. A different cutoff would change the nine errors and the accuracy. The paper should not say that 0.85 maximizes accuracy.

3. **Training-loop accuracy is a different number.** 0.9404 is the Keras validation accuracy on the augmented validation pipeline. The 0.85-rule accuracy on the 150 original validation photographs is 0.9667. The test accuracy is 0.9308. Using 94.04% as the system’s accuracy would misstate the operating rule.

4. **AUC did not improve.** Test ROC AUC is 0.9848, below the previous recorded 0.9905, while accuracy and macro F1 rose. Ranking quality and accuracy at one cutoff are different claims.

5. **Acceptance is not correctness.** All 130 test photographs passed the gates, so end-to-end accuracy equals classifier accuracy. On synthetic new backgrounds, acceptance is 0.8692 of 260. Those composites are not an independent field trial. The share that would have been classified correctly after acceptance is **not verified**.

6. **Other citrus.** iNaturalist other-citrus rejection is 0.7644 of 505. Studio lemon and orange sets are refused at about 0.97 or higher. Species validation is strong on the packaged sets and weaker on real photographs of related citrus.

7. **Split balance.** The collection is balanced only in total. Training is 365 Healthy and 355 Damaged. Test is 60 Healthy and 70 Damaged. Class weights on the expanded training set compensate during loss computation. They do not make the test set balanced.

8. **What balancing removed.** Seventy-one older manifest rows were dropped so that each class totals 500. The image files were not deleted. The test identities were kept. The removed rows are a selection step. The paper should say that the 1,000-row set is a balanced subset of the previous 1,071-row manifest, not a newly collected balanced sample.

9. **Studio versus cellphone.** The last folder inventory, which predates balancing, was dominated by 416×416 images. All 200 cellphone photographs remain in training and validation. None entered the test set. Generalization from the 130-image test set to new outdoor photographs is **not verified** for this classifier.

10. **Groups and near duplicates.** The current manifest has no group id in more than one split. The older dataset report still lists near-duplicate pairs from the pre-balance folder scan. How many of those pairs remain inside the 1,000 rows was **not** recomputed.

11. **Blur and camera quality.** Photographs below sharpness 8.158 are refused. The system does not correct focus, exposure, or resolution. Camera-model effects are **not verified**.

12. **Synthetic images.** The 1,690 extra training images are generated from manifest leaves. They increase the number of backgrounds the optimizer sees. They are not 1,690 new leaves.

13. **Confidence.** The stored confidence of a Damaged decision can be low. The interface marks that case. The class is still Damaged. Confidence is not a disease probability.

14. **Display of an older metrics file.** `evaluation_metrics.json` still names `mobilenetv2-20261121-1141`. `GET /api/model` serves it to the settings panel. Readers of the running interface can see a different accuracy from Section 6 until that artifact is replaced. The classifier loaded from `model_metadata.json` is nevertheless `mobilenetv2-20261121-1635`.

---

## 16. IEEE Research Paper Reference Material

### 16.1 Research methodology

State the task as binary image classification of a photograph into Healthy or Damaged. Describe the sequence in Section 1.8: file checks, blur check, two leaf gates, optional regions, MobileNetV2, and the 0.85 rule. State that test photographs were not used to train or to select the checkpoint. State that leaf-gate cutoffs were not refit on 22 November 2026.

### 16.2 System architecture

Use Section 11 and Section 12. The browser does not run the network. FastAPI loads the Keras model once, writes `detection_logs`, and stores the image in the private bucket or the local fallback.

### 16.3 Dataset preparation

Use the table in Section 3.1. State that the total is balanced at 500 and 500, that the splits are not each balanced, that 71 rows were removed from training and validation only, and that the 130 test identities are unchanged. Separate the 1,000 photographs from the 2,410 images seen by the optimizer.

### 16.4 Model development

Use Section 4. Report ImageNet initialization, frozen-head training, fine-tuning of the top 40 layers, frozen Batch Normalization, binary cross-entropy, Adam at 0.001 then 0.00001, dropout 0.30, and the saved class weights. Report 15 + 15 epochs and 37.0 minutes. Do not claim a GPU.

### 16.5 Experimental evaluation

Two experiments:

1. Classifier only, gates off, threshold 0.85, original manifest rows (`balanced_evaluation_85.json`).
2. Full application path, both gates, same threshold, same 130 test photographs, plus synthetic background and cluster acceptance and the negative collections (`gate_evaluation.json`, `evaluate_gate.py`).

### 16.6 Results and discussion

Lead with Section 6.2. Then state that end-to-end accuracy on these 130 photographs is the same 0.9308 because acceptance was 1.0. Then state the negative-rejection table, and the 0.7644 iNaturalist result, as the species-validation result. If the previous model is mentioned, keep it in a separate comparison and include the AUC decrease.

### 16.7 Limitations

Use Section 15, especially the nine errors, the non-optimal status of 0.85, the citrus gap, the absence of the cellphone photographs from the test split, and the difference between 0.9404 and 0.9308.

### 16.8 Conclusion support that the artifacts allow

The deployed system reports Healthy only when P(Healthy) ≥ 0.85. On the 130 held-out test photographs, the current MobileNetV2 matched the manifest label on 121 photographs (accuracy 0.9308, macro F1 0.9296, ROC AUC 0.9848). The same 130 photographs were all accepted by the leaf check, so the end-to-end accuracy on that set is also 0.9308. The leaf check rejected most packaged non-calamansi collections at rates of about 0.97 to 1.00 and rejected 0.7644 of the iNaturalist other-citrus photographs. These sentences do not claim disease identification or field accuracy beyond the stored sets.

### 16.9 Suggested table titles and figure captions

| ID | Suggested title | Source status |
|---|---|---|
| Table I | Distribution of the 1,000-photograph manifest | Ready from Section 3.1 |
| Table II | MobileNetV2 training settings | Ready from Section 4 |
| Table III | Held-out test metrics at the 0.85 rule | Ready from Section 6.2 |
| Table IV | Confusion matrix on the 130-photograph test set | Ready from Section 6.2 |
| Table V | Full-pipeline acceptance and end-to-end accuracy | Ready from Section 8.2 |
| Table VI | Rejection rates on non-calamansi test collections | Ready from Section 8.3 |
| Figure 1 | System architecture from browser to stored detection | Diagram must still be drawn. Mermaid in Section 1 is a source sketch, not a paper figure file. |
| Figure 2 | Training and validation curves | `backend/outputs/training_curves.png` exists. This inspection did not open the image. Confirm that the file’s date matches 22 November 2026 before submission. |
| Figure 3 | Confusion matrix | `backend/outputs/balanced_confusion_matrix_85.png` exists. Confirm its contents match Section 6.2 before submission. `confusion_matrix.png` is a separate, older evaluation figure and should not be used for this model without inspection. |

---

## 17. Current Artifacts and File References

| Artifact | Path | Role on 22 November 2026 |
|---|---|---|
| Condition-model weights | `backend/models/calamansi_mobilenetv2.keras` | Deployed classifier |
| Condition-model metadata | `backend/models/model_metadata.json` | Version, counts, training metrics |
| Training history | `backend/outputs/training_history.json` | 30 epochs, fine-tune boundary at 15 |
| Training curves | `backend/outputs/training_curves.png` | Written by `train_model.py`; image contents not re-opened here |
| Balanced manifest | `backend/outputs/splits.csv` | 1,000 rows; hash matches the evaluation |
| Balance report | `backend/outputs/balance_500_report.json` | How the 1,000 rows were selected |
| Pre-balance manifest | `backend/outputs/splits_before_balance_20261121_232812.csv` | Proves the test rows were unchanged |
| Classifier evaluation | `backend/outputs/balanced_evaluation_85.json` | Primary 0.85-rule metrics |
| Balanced confusion-matrix image | `backend/outputs/balanced_confusion_matrix_85.png` | Present; contents not re-opened here |
| Full-pipeline evaluation | `backend/outputs/gate_evaluation.json` | 22 November gate-and-classifier report |
| Previous gate report | `backend/outputs/gate_evaluation_backup_20261122_010408.json` | 19 October report, kept as backup |
| Previous 0.85-rule test scores | `backend/outputs/field_retrain_eval.json` | Historical comparison only |
| Previous model’s evaluation file | `backend/outputs/evaluation_metrics.json` | Still names `mobilenetv2-20261121-1141`. Not the current result. |
| Older folder inventory | `backend/outputs/dataset_report.json` | Pre-balance. Do not cite its split counts as current. |
| Species gate | `backend/models/leaf_gate.npz`, `leaf_gate_extractor.keras`, `leaf_gate_cnn.keras`, `leaf_gate.json` | Deployed; threshold file dated 19 October 2026 |
| General gate | `backend/models/leaf_gate_general.npz`, `leaf_gate_general_extractor.keras`, `leaf_gate_general_cnn.keras` | Deployed |
| Gate blur and region settings | `backend/models/leaf_gate_config.json` | Sharpness 8.158, region fraction 0.20 |
| Training script | `backend/train_model.py` | Procedure in Section 4 |
| Inference | `backend/predict.py` | Gates and `decide` |
| Gate evaluation script | `backend/evaluate_gate.py` | Writer of `gate_evaluation.json` |
| API | `backend/main.py`, `backend/auth.py`, `backend/admin.py` | Sections 11–13 |
| Schema | `supabase/schema.sql`, `supabase/migrations/002_auth_profiles.sql`, `supabase/migrations/003_healthy_85_rule.sql` | Section 12 |
| Interface | `frontend/src/` | Sections 9 and 10 |

Missing or not usable as current evidence:

- A training stdout log for the 37-minute run. `training_log.txt` is the October run.
- A stored count of synthetic validation images.
- A recorded CPU or GPU identity for the 37-minute run.
- A regenerated `dataset_report.json` for the 1,000-row manifest.
- A `model_version` field inside `gate_evaluation.json`.
- A field evaluation of this classifier on newly collected outdoor photographs held out of training.
- A pytest result file for 22 November 2026.

---

## 18. Implementation Summary for 22 November 2026

1. The source manifest contains **1,000** photographs, **500 Healthy and 500 Damaged**. **Verified.**
2. The held-out test set remains **130** photographs, **60 Healthy and 70 Damaged**, identical to the pre-balance test rows. **Verified.**
3. MobileNetV2 retraining finished as version **`mobilenetv2-20261121-1635`** at **12:35:50 AM Philippine time on 22 November 2026**. **Verified.**
4. The run recorded **15 head epochs and 15 fine-tuning epochs** and **37.0 minutes**. **Verified.** The processor is **not verified**.
5. The checkpoint’s stored validation loss is **0.1219**, Keras validation accuracy **0.9404**, and validation AUC **0.9911**. **Verified as training-loop metrics.** They are not the 0.85-rule test accuracy.
6. On the 130 test photographs, with the leaf check off and the 0.85 rule on, the classifier is correct on **121** photographs: accuracy **0.9308**, macro F1 **0.9296**, ROC AUC **0.9848**. **Verified.**
7. The production rule is Healthy only when P(Healthy) ≥ **0.85**. **Verified** in `config.py` and `predict.py`.
8. The full-pipeline file written at 1:11 AM Philippine time records **100% acceptance** of those 130 photographs and **0.9308** accepted-and-correct. **Verified** as saved rates. Because none was rejected, end-to-end accuracy equals classifier accuracy.
9. Synthetic new-background acceptance is **0.8692** of 260, and branch-cluster acceptance is **0.995** of 200. These are acceptance rates. **Verified.**
10. Non-calamansi rejection matches Section 8.3, including **0.7644** on 505 iNaturalist other-citrus photographs. **Verified.** This is not 100% species identification.
11. Both gates are what `Predictor()` loads, and `evaluate_gate.py` calls `Predictor()`. **Partially verified** for the saved file, because the JSON does not name the two gate prefixes.
12. Frontend routes, FastAPI routes, schema files, and the security controls in Sections 9–13 are **implemented**. A new execution of the automated test suite on this date is **not verified**.
13. The weight file, the 1,000-row manifest, and the two evaluation JSON files named above were left in place.

### Verification ledger

| Topic | Status |
|---|---|
| Manifest counts, test-set identity, cellphone rows retained | Tested and verified |
| Model version, epoch count, duration, parameter count, training-loop loss and AUC | Tested and verified |
| 0.85-rule test, validation, and training-photograph scores in `balanced_evaluation_85.json` | Tested and verified |
| Full-pipeline acceptance and 0.9308 end-to-end rate | Tested and verified as the contents of `gate_evaluation.json` |
| Dual-gate use inside that run | Partially verified from `evaluate_gate.py` and `CombinedGate` |
| Expanded training size 2,410 and 1,690 variants | Tested and verified from saved class weights |
| Expanded validation size | Not verified |
| CPU versus GPU for this run | Not verified |
| Which of the frozen-head or fine-tuned weights was kept | Not verified |
| Live Supabase project matches the SQL files | Not verified |
| pytest and browser sessions on this date | Not verified |
| `dataset_report.json` split counts | Not current. Superseded by `splits.csv`. |

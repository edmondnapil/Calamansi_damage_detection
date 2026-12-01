# Web-Based Calamansi Leaf Damage Detection Using Image Classification

**Updated project reference** (20 November 2026). This file follows the same ground as `README.md` and replaces the parts of that guide that no longer match the running system. Use this file for the documentation paper and for setup. The raw training numbers are still in `RESULTS.md` and `backend/outputs/`.

A web application that checks whether a photo shows a calamansi leaf, then classifies an accepted leaf as **Healthy** or **Damaged**.

* **Machine learning:** TensorFlow / Keras transfer learning. The deployed health classifier is **MobileNetV2**. The calamansi-leaf check uses **logistic regression**, **PCA nearest-neighbour distance**, and a second **fine-tuned MobileNetV2**. EfficientNetB0 was the comparison candidate and is not the deployed classifier.
* **Backend:** Python 3.12, FastAPI, Uvicorn (`backend/`)
* **Frontend:** React 18, Vite, TypeScript, Tailwind CSS (`frontend/`)
* **Database / storage / accounts:** Supabase PostgreSQL, Supabase Storage, and Supabase Auth. A local SQLite fallback is used until Supabase is configured.

> **Scope.** This is binary image classification, not object detection. Every upload is checked for blur and then for “is this a calamansi leaf?”. Images that fail are rejected with “Invalid Image: This image could not be verified as a calamansi leaf. Please upload a clear photo of a calamansi leaf.” They are not classified and not saved. An accepted image is **Healthy Leaf** only when the model’s P(Healthy) is **at least 85%**. Every other accepted leaf is **Damaged Leaf**. The system does not name a disease or a pest and does not draw bounding boxes. The scores are the model’s probabilities, not a professional diagnosis.

---

## Contents

1. [What is updated](#1-what-is-updated)
2. [Project structure](#2-project-structure)
3. [Technologies](#3-technologies)
4. [The dataset](#4-the-dataset)
5. [Machine learning models](#5-machine-learning-models)
6. [How a photo is classified](#6-how-a-photo-is-classified)
7. [Results](#7-results)
8. [Application features](#8-application-features)
9. [Setup guide (Windows PowerShell)](#9-setup-guide-windows-powershell)
10. [API reference](#10-api-reference)
11. [Security notes](#11-security-notes)
12. [Limitations](#12-limitations)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. What is updated

| Topic | Older description | Current system |
|---|---|---|
| Health decision | Often described as a 0.5 cutoff, with the predicted-class probability shown as “confidence” | **Healthy only if P(Healthy) ≥ 0.85.** Otherwise Damaged. The result panel shows the classification, both prediction scores, and the 85% threshold. It does not label the Damaged score as the confidence of the decision. |
| Leaf check | One logistic-regression gate plus a novelty check | **Both** a species check and a general check must accept the image. Each check has logistic regression, a PCA novelty distance, and a fine-tuned MobileNetV2. A blur check and a region vote run as well. |
| Active classifier | “MobileNetV2 and EfficientNetB0; the better one is used” | Deployed file is `calamansi_mobilenetv2.keras`, version `mobilenetv2-20261121-1141` (21 November 2026). It was retrained on the original photos plus 200 new field photos (85/85 train, 15/15 validation). The 130-image test set was not changed. EfficientNetB0 was not retrained. |
| Test accuracy to cite | The October model at 0.5 was 96.92% (126/130); at the live 0.85 rule it was 90.00% (117/130) | The 21 November model, same 130 test photos: **96.15% (125/130) at 0.5** and **87.69% (114/130) at the live 0.85 rule**. See section 7.0. |
| Result screen | Class plus one confidence percentage | Classification heading, Healthy and Damaged scores, 85% mark on the Healthy bar, and a written reason. A Damaged result explains that the Healthy score missed 85% and tells the user to inspect the leaf. A weak score or a multi-region photo also suggests a clearer image. |
| Homepage | Static photographs | The same layout, with a CSS scan line, corner markers, and a cycling status (AI Scanning… / Analyzing Leaf… / Detection Ready) on each homepage photo. |
| Accounts | Added after the first detector | Required. Landing page is public. Detect, logs, reports, and admin require a verified account. |

On 21 November 2026 the classifier was retrained after 200 new field photos were added to train and validation only. `backend/outputs/evaluation_metrics.json` is now the 0.5 evaluation of that model. Section 7.0 is the number to cite. Section 7.1 is the previous model (15 October weights, scored on 20 November) and is kept for comparison.

---

## 2. Project structure

```text
Web-Based Calamansi Leaf Damage Detection Using Image Classification/
├── train/ valid/ test/          original Roboflow dataset export (left untouched)
│   ├── healthy/  damaged/
│   └── _classes.csv
├── backend/
│   ├── config.py                paths, 224 px input, HEALTHY_MIN_CONFIDENCE (0.85)
│   ├── check_external_duplicates.py
│   ├── dataset_exclusions.csv   the 150 copied citrus images, excluded from training
│   ├── prepare_dataset.py       leakage-free 70/15/15 group split
│   ├── train_model.py           Healthy/Damaged MobileNetV2 (EfficientNetB0 optional)
│   ├── evaluate_model.py        held-out test metrics of the classifier
│   ├── download_ood_data.py     public "not calamansi" images
│   ├── train_gate.py            species and general leaf checks
│   ├── evaluate_gate.py         end-to-end leaf-check evaluation
│   ├── download_inat.py         iNaturalist citrus photos (test only)
│   ├── calibrate_gate.py        blur and region settings
│   ├── evaluate_species.py      lemon/lime/orange versus calamansi
│   ├── compare_species.py       before/after species table
│   ├── diagnose_dataset.py      every dataset file through the app pipeline
│   ├── predict.py               load, preprocess, gates, 85% decision, CLI
│   ├── storage.py               Supabase or local SQLite
│   ├── auth.py                  accounts, sessions, CSRF, lockout
│   ├── admin.py                 administrator API
│   ├── create_admin.py          one-time default administrator
│   ├── main.py                  FastAPI application
│   ├── tests/                   pytest (temporary local database, never Supabase)
│   ├── models/                  .keras classifier, leaf_gate*, metadata
│   ├── ood_data/                negative datasets (downloaded, not in git)
│   └── outputs/                 splits, metrics, plots
├── frontend/                    React + Vite + TypeScript + Tailwind
├── supabase/
│   ├── schema.sql               detection_logs, RLS, private leaf-images bucket
│   └── migrations/
│       ├── 002_auth_profiles.sql
│       └── 003_healthy_85_rule.sql
├── setup.bat / setup.ps1
├── start.bat / start.ps1        http://localhost:8000
├── RESULTS.md                   training and evaluation write-up
├── UPDATED.md                   this file
└── README.md                    original setup guide
```

---

## 3. Technologies

Versions are the ones locked for this project (`backend/requirements-lock.txt`, `frontend/package.json`).

### Machine learning and images

| Technology | Version | Role |
|---|---|---|
| Python | 3.12 | Training and API. TensorFlow 2.19 does not support 3.13 or 3.14. |
| TensorFlow | 2.19.0 | Training and inference |
| Keras | 3.15.1 | Model definition |
| NumPy | 2.1.3 | Arrays, distances, metrics |
| scikit-learn | 1.9.1 | Logistic regression, PCA, evaluation metrics |
| Pillow | 12.3.0 | Open, EXIF rotate, resize, Laplacian blur |
| Matplotlib | ≥ 3.9 | Training curves and the confusion-matrix figure |

Training and the reported evaluation ran on **CPU only**. No GPU was used.

### Web application

| Technology | Version | Role |
|---|---|---|
| FastAPI | 0.143.0 | REST API |
| Uvicorn | 0.54.0 | Server on port 8000. Also serves the built React app. |
| HTTPX | 0.28.1 | Server-side Supabase calls (HTTP/1.1 pool, retries) |
| React | 18.3.1 | Interface |
| React Router | 6.28.0 | Pages |
| TypeScript | 5.6.3 | Frontend language |
| Vite | 5.4.11 | Build. Dev server port 5173, proxying `/api` to port 8000. |
| Tailwind CSS | 3.4.17 | Styling, including the dark green theme |
| Recharts | 2.13.3 | Dashboard and report charts |
| pytest | ≥ 8 | API tests |

### Data and accounts

| Technology | Role |
|---|---|
| Supabase PostgreSQL | `detection_logs`, `profiles`, `security_audit_logs` |
| Supabase Storage | Private bucket `leaf-images` (images only, 5 MB). The browser receives a signed URL that lasts one hour. |
| Supabase Auth (GoTrue) | Email, password hashes, 6-digit email codes |
| SQLite | Fallback in `backend/data/` when Supabase is not configured |

The browser never receives a Supabase key. The FastAPI process holds the service-role key.

---

## 4. The dataset

The photographs are the Roboflow export in the project root (`train/`, `valid/`, `test/`, each with `healthy/` and `damaged/`). `prepare_dataset.py` does not move or delete files. It writes `backend/outputs/splits.csv` and `backend/outputs/dataset_report.json`.

| Finding | Detail |
|---|---|
| Original files | 1,238 JPGs, all 416×416, all readable |
| Roboflow copies | 217 files in `train/healthy` end in `_aug`. They are rotated or flipped copies and are excluded. Augmentation is done during training instead. |
| Removed as not calamansi | **150** white-background “damaged” images (`b--NNN-_png…`, `NN-p_png…`). Each matches the public **Citrus Leaves** dataset (Rauf et al., 2019, Mendeley `3f83gxmv57`) at similarity ≥ 0.9999. Listed in `backend/dataset_exclusions.csv`. |
| Genuine calamansi photos | **871** (469 Damaged, 402 Healthy) |
| Exact duplicates | None |
| Near-duplicates | 484 pairs of burst shots of the same leaf |
| Original-split leakage | 46 near-duplicate groups were spread across the Roboflow train/valid/test folders |
| Background | After the exclusion, one leaf on the same blue or purple sheet |

**Split.** A photo, its `_aug` copy, and its burst near-duplicates stay together. Near-duplicate rule: timestamps in the file name at most 30 seconds apart with a similar leaf crop, or a near-identical whole image. Groups are assigned **70 / 15 / 15**, stratified by class, seed **42**. The test set is not used for training, model choice, or threshold choice.

| Split | Damaged | Healthy | Total |
|---|---|---|---|
| Train | 329 | 282 | 611 |
| Validation | 70 | 60 | 130 |
| Test | 70 | 60 | 130 |

**Negatives and extra tests** (not part of the 871):

| Data | Use |
|---|---|
| Citrus Leaves (Rauf et al. 2019) | Other citrus leaves and fruit. Also the source of the 150 excluded copies. |
| PlantVillage | Other crop leaves, orange/citrus leaves, backgrounds |
| TensorFlow Flowers, Imagenette, Caltech-101, LFW | Flowers, objects, people |
| BDLemonLeaf (doi:10.17632/643f5bbc2t.6) and Comprehensive Lemon Leaf Disease Dataset (doi:10.17632/44nrn4593f.1) | Lemon-leaf hard negatives, CC BY 4.0 |
| Orange Leaves HLB, Mexico (doi:10.17632/jgkh2jxbwt.1) | Orange-leaf hard negatives, CC BY 4.0. Together with the lemon sets: 1,031 lemon and 453 orange leaves for the 19 October species check. |
| iNaturalist calamansi, lemon, Key lime, Persian lime, makrut lime, orange | **Test only.** Credits in `backend/ood_data/inat/attributions.csv`. |

---

## 5. Machine learning models

Three learned pieces run in the app. All start from **MobileNetV2 pretrained on ImageNet** (Sandler et al., 2018).

### 5.1 Healthy / Damaged classifier (deployed)

| Item | Value |
|---|---|
| Task | Binary image classification |
| File | `backend/models/calamansi_mobilenetv2.keras` |
| Version | `mobilenetv2-20261015-0651` |
| Trained | 15 October 2026, CPU, 39.6 minutes, 30 epochs |
| Parameters | 2,259,265 |
| Input | 224×224×3, pixels 0–255 |
| Inside the model | Rescale by 1/127.5 and offset −1 |
| Head | Dropout 0.3, one sigmoid unit |
| Output | Sigmoid = P(Healthy). P(Damaged) = 1 − P(Healthy) |
| Loss | Binary cross-entropy |
| Optimizer | Adam |
| Class weights | Damaged 0.944, Healthy 1.063 |
| Validation | Loss 0.1286, accuracy 94.15%, AUC 0.9914 |

**Two training stages**

| Stage | What is trained | Learning rate | Budget |
|---|---|---|---|
| Head | Backbone frozen. New sigmoid head. Batch-norm stays in inference mode. | 1×10⁻³ | 15 epochs, early stop patience 4 |
| Fine-tune | Top 40 layers unfrozen. Batch-norm stays frozen. | 1×10⁻⁵ | 15 epochs, early stop patience 5 |

Early stopping restores the best weights. Learning rate drops on a validation-loss plateau (`ReduceLROnPlateau`).

**Augmentation, training images only:** horizontal and vertical flip, rotation up to ±90°, zoom from −15% to +25%, 10% shift, brightness ±0.15, contrast ±0.15. Leaves are also cut out and pasted onto other backgrounds so the classifier does not depend on the blue sheet.

**Why MobileNetV2.** About 611 training photos is too small to train a convolutional network from scratch. MobileNetV2 is small enough to train and to serve on a CPU. In an earlier comparison, EfficientNetB0 reached the same validation accuracy with higher loss, more parameters (about 4.0 million), and slower inference, so only MobileNetV2 was retrained for the current file. `train_model.py --arch efficientnetb0` can still train that candidate. The current `model_metadata.json` does not store EfficientNetB0 scores, so those scores should not be quoted unless they are taken from an archived run.

### 5.2 Calamansi-leaf check

The health classifier only knows calamansi leaves, so its sigmoid would assign Healthy or Damaged to any picture. An image is accepted only when **both** checks in `predict.CombinedGate` accept it.

| Check | Trained | Files |
|---|---|---|
| Species | 19 October 2026, with lemon and orange leaves added as hard negatives | `leaf_gate.npz`, `leaf_gate_extractor.keras`, `leaf_gate_cnn.keras` |
| General | 18 October 2026, on citrus, other plants, flowers, objects, people, and blank images | `leaf_gate_general.*` |

Each check has the same three stages.

**Stage 1a. Logistic regression.** Frozen ImageNet MobileNetV2 features. scikit-learn `LogisticRegression`, `C = 0.5`, `class_weight = "balanced"`, `max_iter = 5000`.

**Stage 1b. Novelty.** PCA to 128 components, fit on calamansi training features. Novelty is the Euclidean distance to the nearest calamansi training example. The distance limit is the 99.5th percentile of validation calamansi distances.

**Stage 2. Fine-tuned MobileNetV2.** Same head pattern as the health model (dropout 0.3, sigmoid, binary cross-entropy, Adam 1×10⁻³ then 1×10⁻⁵, top 40 layers). Damaged calamansi leaves and other-citrus negatives are weighted more heavily. The CNN threshold must keep at least 98% of the validation photos of **each** class.

| Check | Logistic probability | Novelty distance | CNN probability |
|---|---|---|---|
| Species | ≥ 0.0932 | ≤ 0.627 | ≥ 0.0683 |
| General | ≥ 0.1141 | ≤ 0.627 | ≥ 0.0812 |

**Rules that are not neural networks** (`leaf_gate_config.json`, chosen on validation data):

| Rule | Method | Setting |
|---|---|---|
| Blur | Variance of the Laplacian on a grayscale copy whose long side is at most 512 px | Reject if sharpness &lt; **8.158** |
| Region vote | If the whole photo fails, overlapping square windows are checked (50% and 70% of the short side, 50% overlap, at most 16 windows). Accepted windows are classified and averaged. | At least **20%** of the windows must pass |
| Geometry | Non-square photos are padded to a square, then resized with bilinear interpolation | — |

**Tried and not deployed.** Species-check round 2 (`backend/models/species_round2/`) added real iNaturalist plant photos to training. Keeping 98% of the real calamansi validation photos forced the CNN threshold down to 0.007, and rejection of other citrus plants and of objects fell. Those weights are not used.

### 5.3 Preprocessing

The same steps run in training and in the API (`predict.load_image`):

1. Open with Pillow and apply EXIF orientation.
2. Convert to RGB.
3. Pad to a square, then bilinear resize to 224×224.
4. Leave pixels in 0–255. Normalization is inside the saved Keras model.

Uploads may be JPEG, PNG, or WebP, up to **5 MB**. The server re-encodes stored images to JPEG, which strips EXIF (including GPS).

---

## 6. How a photo is classified

This order is fixed in `predict.predict_image`. The 85% rule is `HEALTHY_MIN_CONFIDENCE` in `backend/config.py` (default 0.85). Nothing in the interface changes the score or the class.

1. Reject the photo if it is too blurry to tell calamansi from lemon or lime.
2. Pad to a square and resize to 224×224.
3. Run the species check and the general check on the whole photo.
4. If the whole photo fails, test overlapping windows. Accept only when enough windows pass both checks.
5. Run the MobileNetV2 health model on the accepted view. Several windows are averaged, weighted by how clearly each one looks like a calamansi leaf.
6. Apply the decision rule:
   * **P(Healthy) ≥ 0.85** → classification **Healthy Leaf**. The stored confidence is P(Healthy).
   * **P(Healthy) &lt; 0.85** → classification **Damaged Leaf**. The stored confidence is P(Damaged) = 1 − P(Healthy).
7. Save the record only after that. A rejected image is not saved.

There is no third class. A Healthy score of 53.5% is Damaged, even when 53.5% is higher than the Damaged score, because 53.5% is below 85%.

The result panel states that in words. It shows both scores as prediction scores. The 85% figure in the panel is the threshold, not a confidence reading. A mark on the Healthy bar sits at 85%. When the result is Damaged, the panel says: “The Healthy prediction did not reach the required 85% threshold. Based on the system's classification criteria, this leaf is classified as Damaged.” It then recommends inspecting the leaf. If the saved class probability is under 70% (`LOW_CONFIDENCE_THRESHOLD`) or the photo was accepted from several regions, it also recommends a clearer photo.

`supabase/migrations/003_healthy_85_rule.sql` rewrites older Healthy rows whose stored P(Healthy) is below 0.85 so that Logs and Reports match the rule. It does not change the stored probabilities.

---

## 7. Results

### 7.0 Deployed model after the 21 November retrain (use this in the paper)

Version `mobilenetv2-20261121-1141`. Training photos: 414 Damaged and 367 Healthy. Validation photos: 85 Damaged and 75 Healthy. The test split is still the original 130 images (70 Damaged, 60 Healthy). The 85% rule was not changed.

On those 130 test photos the health classifier alone scores:

| Rule | Correct | Accuracy | Confusion matrix (rows actual Damaged, Healthy) |
|---|---|---|---|
| P(Healthy) ≥ 0.50 | 125/130 | 96.15% | [[68, 2], [3, 57]] |
| P(Healthy) ≥ 0.85 | 114/130 | 87.69% | [[69, 1], [15, 45]] |

At 0.85, Damaged recall is 98.57% (69/70) and Healthy recall is 75.00% (45/60). ROC AUC is 0.9905. Macro F1 at 0.85 is 0.8726.

The 30 new validation field photos, scored by the classifier alone at 0.85, are 29/30 correct. The leaf check was not retrained. With the existing leaf check, 18 of those 30 are accepted and 17 of those 18 are classified correctly. The other 12 are still rejected as not a calamansi leaf.

### 7.1 Previous model, held-out test at the 0.85 rule

Computed 20 November 2026 from version `mobilenetv2-20261015-0651`. These figures are not the deployed model. The images are the 130-row `test` split in `backend/outputs/splits.csv` (70 Damaged, 60 Healthy), loaded with the same `load_image` preprocessing the API uses. The leaf check was not applied: this is the health classifier alone. A photo is Healthy when P(Healthy) ≥ 0.85 and Damaged otherwise. The model was not retrained and the probabilities were not edited.

Confusion-matrix rows are the actual class and columns are the prediction, in the order Damaged, Healthy.

| Class | Precision | Recall | F1-score | Support |
|---|---|---|---|---|
| Damaged | 85.19% (69/81) | 98.57% (69/70) | 0.9139 | 70 |
| Healthy | 97.96% (48/49) | 80.00% (48/60) | 0.8807 | 60 |
| **Overall** | | | **Accuracy 90.00% (117/130)**, macro F1 0.8973 | 130 |

Confusion matrix at 0.85:

|  | Predicted Damaged | Predicted Healthy |
|---|---|---|
| Actual Damaged | 69 | 1 |
| Actual Healthy | 12 | 48 |

Thirteen test images are wrong: 12 Healthy leaves called Damaged, and 1 Damaged leaf called Healthy. ROC AUC on these same probabilities is **0.9864**. AUC does not use the 0.85 cutoff.

### 7.2 Same images at 0.5, recalculated in the same run

The 0.5 cutoff was scored from the same probability vector, not copied from the October file. It matches that file: **126/130 correct (96.92%)**.

| Class | Precision | Recall | F1-score | Support |
|---|---|---|---|---|
| Damaged | 97.14% (68/70) | 97.14% (68/70) | 0.9714 | 70 |
| Healthy | 96.67% (58/60) | 96.67% (58/60) | 0.9667 | 60 |
| **Overall** | | | **Accuracy 96.92% (126/130)**, macro F1 0.9690 | 130 |

|  | Predicted Damaged | Predicted Healthy |
|---|---|---|
| Actual Damaged | 68 | 2 |
| Actual Healthy | 2 | 58 |

### 7.3 What changes between 0.5 and 0.85

Raising the Healthy cutoff from 0.5 to 0.85 changed the predicted label of **11** of the 130 images. Every change was Healthy → Damaged. Ten of those 11 are truly Healthy, so they become new errors. One is truly Damaged, so a previous error is corrected. Net correct count: 126 − 10 + 1 = **117**.

| Measure | Threshold 0.5 | Threshold 0.85 | Change |
|---|---|---|---|
| Accuracy | 96.92% (126/130) | 90.00% (117/130) | −6.92 percentage points |
| Damaged precision | 97.14% | 85.19% | −11.95 points |
| Damaged recall | 97.14% | 98.57% | +1.43 points |
| Damaged F1 | 0.9714 | 0.9139 | −0.0575 |
| Healthy precision | 96.67% | 97.96% | +1.29 points |
| Healthy recall | 96.67% (58/60) | 80.00% (48/60) | −16.67 points |
| Healthy F1 | 0.9667 | 0.8807 | −0.0860 |
| Macro F1 | 0.9690 | 0.8973 | −0.0717 |
| ROC AUC | 0.9864 | 0.9864 | unchanged |

The 0.85 rule is stricter about calling a leaf Healthy. Healthy recall falls from 96.67% to 80.00% because 10 true Healthy leaves now fall below 0.85. Damaged recall rises from 97.14% to 98.57% because one Damaged leaf that had been called Healthy at 0.5 is now called Damaged. Healthy precision rises because almost every leaf that still clears 0.85 is truly Healthy (48 of 49).

The October file `backend/outputs/evaluation_metrics.json` was not overwritten. Its validation accuracy (95.38%), train accuracy without augmentation (96.24%), and the new-background stress test below were measured at 0.5 and were **not** repeated at 0.85.

The same test leaves on new backgrounds, from that 0.5 file (a stress test, not a field test):

| Condition | n | Accuracy | ROC AUC |
|---|---|---|---|
| Original test photos | 130 | 96.92% | 0.9864 |
| Single leaf on a new background | 260 | 89.62% | 0.9501 |
| Branch-like clusters | 200 | 99.00% | 0.9990 |

**Full pipeline** after the leaf check (held-out images; see `RESULTS.md` sections 6–8). These pipeline percentages were not recomputed in the 20 November run, so they are not the 0.85 operating point:

| Images | Result |
|---|---|
| Calamansi test photos | 100% accepted, **96.9%** accepted and correctly classified |
| Single lemon leaves (124) / orange leaves (66) wrongly accepted, after the species check | **2.4% / 3.0%** (were 25.8% / 68.2%) |
| Real lemon / Key lime / Persian lime / makrut lime / orange **plants** wrongly accepted | about 22% / 25% / 25% / 37% / 9% |
| Real calamansi plants with a clear leaf (47) | 38.3% accepted |

A six-photo real-world spot check (`evaluate_realworld.py`) behaved as expected, including a branch with fruit (accepted) and fruit-only crops (rejected). Six images are a spot check, not a field accuracy.

---

## 8. Application features

### Pages

| Route | Who | What it does |
|---|---|---|
| `/` | Public | Landing page: project summary, how it works, features, photo credits. Homepage photos carry the CSS scan animation. |
| `/register`, `/login` | Public | Account creation and sign-in |
| `/verify-email` | Public | 6-digit signup code |
| `/forgot-password`, `/reset-password` | Public | 6-digit reset code, then a new password |
| `/app` | Signed-in user | Dashboard: own counts, recent detections, charts |
| `/app/detect` | Signed-in user | Upload, camera, or paste a photo. Result panel as in section 6. |
| `/app/logs`, `/app/logs/:id` | Signed-in user | Own history and one record (scores, 85% threshold, explanation) |
| `/app/reports` | Signed-in user | Date range, class counts, CSV export |
| `/app/activity` | Signed-in user | Own security events |
| `/app/settings` | Signed-in user | Model and leaf-check description |
| `/admin` | Administrator | Overview |
| `/admin/users` | Administrator | Search, suspend, reactivate, delete |
| `/admin/activity` | Administrator | Audit log |
| `/admin/detections` | Administrator | All users’ detections |
| `/admin/account` | Administrator | Own account and password |

Roles are `user` and `admin`. Public registration always creates `user`. Account status is `active` or `suspended`.

### Other behaviour

* Dark and light theme, same green palette.
* Drag-and-drop, file picker, camera (`localhost` or HTTPS), and Ctrl+V paste.
* Each user sees only their own detections. Administrators see all.
* Reports export CSV: id, local time (Asia/Manila), class, confidence percent, both probabilities, filename, model version.
* Homepage scan animation is decorative CSS (`transform` and `opacity` only). It does not call the model. Reduced-motion settings hide the moving line.

---

## 9. Setup guide (Windows PowerShell)

Commands assume PowerShell in the project folder:

```powershell
cd "C:\xampp\htdocs\Web-Based Calamansi Leaf Damage Detection Using Image Classification"
```

XAMPP only provides the folder. The app does not run on Apache or PHP.

### 9.1 Prerequisites

* **Python 3.12.** `winget install --id Python.Python.3.12 -e --scope user`
* **Node.js 18+.** `node --version`

### 9.2 Python environment

```powershell
cd backend
& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If activation is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or call `.\.venv\Scripts\python.exe` directly.

### 9.3 Prepare, train, and evaluate

From `backend/` with the virtual environment active. Seed 42 makes the split identical. Another CPU can move the scores slightly. The models already in `backend/models/` are the ones described above. Retrain only when you intend to replace them.

```powershell
python download_ood_data.py
python check_external_duplicates.py
python prepare_dataset.py
python train_model.py --arch mobilenetv2
python evaluate_model.py
python train_gate.py
python calibrate_gate.py
python evaluate_gate.py
python download_inat.py
python evaluate_species.py
python -m pytest -q
```

`python train_model.py` without `--arch` can also train the EfficientNetB0 candidate and keep the lower validation loss. The deployed artifact documented here is the MobileNetV2 run of 15 October 2026.

### 9.4 Supabase

1. Create a project at <https://supabase.com>. Copy the project URL and the **service_role / secret** key from Project Settings → API. The anon key is not used.
2. SQL Editor: run `supabase/schema.sql`, then `supabase/migrations/002_auth_profiles.sql`, then `supabase/migrations/003_healthy_85_rule.sql`.
3. Confirm `detection_logs` has RLS on, and Storage has a **private** bucket `leaf-images` (5 MB, JPEG/PNG/WebP).

```powershell
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Leave them empty to use SQLite. `DB_BACKEND=supabase` refuses to start without Supabase.

**SMTP** (Authentication → Emails → SMTP) is required to send codes outside the Supabase team. Templates must include `{{ .Token }}`. Email OTP length 6, expiration 300 seconds, confirm email on.

**First administrator** (no web form does this):

```powershell
python create_admin.py --email admin@your-school.edu.ph --name "System Administrator" --username admin
```

The temporary password is printed once. The first sign-in must change it.

### 9.5 Run the app

One server, which is how this copy is used:

```powershell
cd frontend
npm install
npm run build
cd ..\backend
.\.venv\Scripts\Activate.ps1
uvicorn main:app --port 8000
```

Open <http://localhost:8000>. After a frontend change, run `npm run build` again and refresh. `start.bat` does the same launch.

Development with hot reload: `npm run dev` in `frontend/` (port 5173) and Uvicorn on port 8000.

Health check: <http://localhost:8000/api/health> should show the model loaded and the database connected.

### 9.6 Moving to another computer

`pack_project.ps1` zips the code, dataset, and models, and leaves out `.venv`, `node_modules`, `ood_data`, and `backend\.env`. Copy `.env` separately. On the other PC install Python 3.12 and Node.js, extract to a short path, run `setup.bat`, then `start.bat`.

---

## 10. API reference

State-changing `/api/` requests need the CSRF cookie from `GET /api/auth/csrf`, sent back as `X-CSRF-Token`.

| Method and path | Purpose |
|---|---|
| `POST /api/auth/register` | Name, username, email, password. Sends the 6-digit code. |
| `POST /api/auth/verify-email` | Code. Verifies and signs in. |
| `POST /api/auth/resend-code` | New signup code, with cooldown. |
| `POST /api/auth/login` | Email and password. Lockout after repeated failures. |
| `POST /api/auth/refresh` / `logout` | Renew or end the session. |
| `GET /api/auth/me` | Current user. |
| `POST /api/auth/forgot-password` / `reset-password` | Generic reply, then code and new password. Reset signs out every session. |
| `POST /api/auth/change-password` | Current and new password. Signs out other devices. |
| `GET /api/admin/overview` | Administrators: account and detection counts. |
| `GET/PATCH/DELETE /api/admin/users` | Administrators: search and manage accounts. |
| `GET /api/admin/activity` | Administrators: audit log. |
| `GET /api/health` | Model, database, upload limit. |
| `POST /api/predict` | One image. Classifies and stores, or returns `not_calamansi_leaf` and stores nothing. |
| `GET /api/detections` | Paged history of the signed-in user (administrators: all). |
| `GET /api/detections/{id}` | One record. |
| `GET /api/stats` | Dashboard aggregates. |
| `GET /api/reports` | Date-range summary, including `healthy_min_confidence`. |
| `GET /api/reports/export` | CSV. |
| `GET /api/model` | Metadata and offline metrics for Settings. |

`POST /api/predict` returns the class already decided with the 85% rule, plus `prob_healthy`, `prob_damaged`, `confidence` (probability of the reported class), `healthy_min_confidence` (0.85), and `low_confidence` when that class probability is under 0.70.

Error codes: `400` bad input, `401` signed out, `403` unverified, suspended, or not an administrator, `413` too large, `415` unsupported type, `422` unreadable or not a calamansi leaf, `429` lockout or too many codes, `502` save failed, `503` model or database unavailable. The API does not invent a prediction when the model is missing.

---

## 11. Security notes

| Control | Setting |
|---|---|
| Password | 8–72 characters, lower, upper, digit, symbol, and not the email name or username |
| Email code | 6 digits, hashed by Supabase, single-use |
| Resend | 60 seconds, at most 5 per hour per email |
| Wrong codes | 5 per sent code, then a new code is required |
| Login lockout | 5 failures per email, or 30 per IP in 15 minutes, then 15 minutes |
| Cookies | `cl_at` and `cl_rt` are HttpOnly. `cl_csrf` is the double-submit token. |
| HTTPS | Set `AUTH_COOKIE_SECURE=true` in production |
| Rows | RLS on, no anon/authenticated policies. Writes use the service role, from model output only. |
| Roles | A user cannot change their own role. Administrators cannot suspend or delete themselves or another administrator. |
| Audit | Email and IP are stored as HMAC prefixes, not in the clear. Passwords and codes are not logged. |

---

## 12. Limitations

* On the 130 held-out sheet photos, the deployed classifier at the live 0.85 rule is **87.69% (114/130)** accurate. The 96.15% figure is the same photos at a 0.5 cutoff. The 30 new field validation photos are 29/30 correct when the leaf check is skipped, and 17/30 when the existing leaf check must accept them first.
* Genuine training photos share one backdrop. Acceptance of real on-tree calamansi photos is much lower (about 38% on 47 reviewed iNaturalist photos).
* Single lemon and orange leaves are rejected about 97–98% of the time. Whole plants of other citrus still pass roughly one time in four, and more often for makrut lime.
* Blurred photos are rejected rather than guessed.
* The six-photo real-world check is a spot check.
* Calamansi was not compared with mandarin. No single-leaf lime dataset was used. Limes were tested on plant photos only.

---

## 13. Troubleshooting

| Problem | What to do |
|---|---|
| TensorFlow will not install | Use Python 3.12, not 3.13 or 3.14. |
| `/api/health` says the model is not loaded | Confirm `backend/models/calamansi_mobilenetv2.keras` and `model_metadata.json` exist, then restart Uvicorn. |
| Predict returns 503 about the leaf-check model | `leaf_gate*` and `leaf_gate_general*` must both be present. Run `train_gate.py` if they are missing. The API will not classify an unchecked image. |
| “Account service is temporarily unreachable” | The PC cannot reach Supabase Auth. A paused project must be resumed and given a minute to start. If the dashboard is already active, the computer’s DNS may still be answering that the project host does not exist. Flush DNS (`ipconfig /flushdns`). If it persists, set the adapter DNS to `8.8.8.8` and `1.1.1.1`. |
| Invalid API key / database unavailable | `SUPABASE_URL` and the service-role key in `backend/.env`. Restart Uvicorn after editing `.env`. |
| `relation "profiles" does not exist` or account routes fail | Run `002_auth_profiles.sql` after `schema.sql`. |
| Old Healthy rows disagree with the 85% rule | Run `003_healthy_85_rule.sql` once. |
| Frontend on port 8000 looks old | `npm run build` in `frontend/`, then refresh. Port 8000 serves `frontend/dist`, not the Vite dev server. |
| Blank page after a navigation | Rebuild and restart. The app now shows an error boundary instead of a silent blank page. |
| “Invalid Image” on a `b--NNN-` or `NN-p_` file | Expected. Those files are the excluded citrus copies, not calamansi. |
| “Invalid Image” on a real calamansi photo | Use one leaf, sharp, filling the frame, in even light, on a plain background. Leaves on the tree or in a pile are often rejected. A blurry photo is rejected with its own reason. |
| A lemon or orange plant photo is accepted | Known limit. Photograph one leaf, not the whole plant. |
| Camera button missing | Browsers allow the camera only on `localhost` or HTTPS. Upload still works. |
| CORS error | Add the frontend origin to `CORS_ORIGINS` and restart. |
| Training is slow | It is on CPU. `--arch mobilenetv2` trains one candidate. |

---

## Short methodology paragraph

The system is a web application for binary classification of a calamansi leaf photograph as Healthy or Damaged. A user upload is tested for blur and then passed through two calamansi-leaf checks. Each check combines logistic regression on frozen ImageNet MobileNetV2 features, a 128-component PCA nearest-neighbour novelty score, and a fine-tuned MobileNetV2. Only an image accepted by both checks is classified. The classifier is a MobileNetV2 network pretrained on ImageNet, fine-tuned with binary cross-entropy and Adam on 781 calamansi photographs (414 Damaged, 367 Healthy), with 160 validation images for early stopping and 130 test images held out. On the 130 held-out test photographs, scoring the same model probabilities at 0.5 gives 96.15% accuracy (125/130). Scoring them with the deployed rule, Healthy only when P(Healthy) is at least 0.85, gives 87.69% accuracy (114/130), macro F1 0.8726, and ROC AUC 0.9905. The application is implemented in Python (FastAPI, TensorFlow 2.19) and React, and it stores accounts and detection history in Supabase.

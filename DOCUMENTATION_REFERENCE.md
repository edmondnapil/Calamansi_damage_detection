# Documentation reference

**Project title:** Web-Based Calamansi Leaf Damage Detection Using Image Classification

This file collects the algorithms, technologies, dataset, training procedure, evaluation numbers, and system design of the project so they can be reused in a documentation paper. Numbers below come from the files produced by the actual training and evaluation runs (`backend/models/model_metadata.json`, `backend/outputs/evaluation_metrics.json`, `backend/models/leaf_gate.json`, `backend/models/leaf_gate_config.json`, and `RESULTS.md`). Dates are the dates those runs were saved.

The deployed classifier is **MobileNetV2**, version `mobilenetv2-20261015-0651`, trained on 15 October 2026. An earlier run on 14 October 2026 (95.38% test accuracy) is kept only for comparison in `RESULTS.md` section 2 and in `backend/models/previous_v1/`. Use the 15 October numbers in the paper.

---

## 1. What the system does

The system is a web application that takes a photograph and answers two questions in order:

1. **Is this a calamansi leaf?** A separate leaf check runs first. Images that are not recognised as a calamansi leaf are rejected with an invalid-image message. They are not classified and they are not saved.
2. **Is that leaf healthy or damaged?** Only an accepted image is passed to a binary image classifier. The two labels are **Healthy** and **Damaged**.

This is **binary image classification**, not object detection. The system does not name a disease or a pest, and it does not draw bounding boxes.

A leaf is reported **Healthy** only when the model’s probability of Healthy is at least **0.85**. Every other accepted leaf is reported **Damaged**. Confidence shown in the interface is the model’s probability of the reported class. Results under **0.70** confidence are flagged as low confidence. The application timezone for charts and reports is **Asia/Manila**.

---

## 2. Machine learning algorithms

Three learned components are used. All of them start from **MobileNetV2 pretrained on ImageNet** (transfer learning). A fourth algorithm, **EfficientNetB0**, was trained in an earlier comparison and was not selected.

### 2.1 Healthy / Damaged classifier (the model the app uses)

| Item | Value |
|---|---|
| Task | Binary image classification |
| Architecture | MobileNetV2 (Sandler et al., 2018), ImageNet weights, global average pooling |
| Head | Dropout 0.3, then one Dense unit with **sigmoid** activation |
| Output meaning | Sigmoid = P(Healthy). P(Damaged) = 1 − P(Healthy) |
| Parameters | 2,259,265 |
| Input | 224 × 224 × 3, pixel values 0–255 |
| Built-in preprocessing | Rescale by 1/127.5 and offset −1 (the range MobileNetV2 expects) |
| Loss | Binary cross-entropy |
| Optimizer | Adam |
| Class weights | Inverse-frequency, balanced. Damaged 0.944, Healthy 1.063 |
| Model file | `backend/models/calamansi_mobilenetv2.keras` |
| Model version | `mobilenetv2-20261015-0651` |
| Trained at | 2026-10-15, CPU only, 39.6 minutes, 30 epochs |

**Why transfer learning.** The training set has 611 photographs. Training a convolutional network from scratch on that size overfits. MobileNetV2 is small enough to train and to serve on a CPU, which is what this project used (no GPU).

**Why MobileNetV2 and not EfficientNetB0.** `train_model.py` can train both with the same recipe and keep the one with the lower validation loss. In the earlier comparison the two reached the same validation accuracy; MobileNetV2 had lower loss, fewer parameters (about 2.3 million versus about 4.0 million for EfficientNetB0), and faster inference. Only MobileNetV2 was retrained on the corrected dataset. The paper should say EfficientNetB0 was the comparison candidate, and should not quote EfficientNetB0 scores unless they are taken from an archived run, because the current `model_metadata.json` stores only the MobileNetV2 candidate.

**Training schedule (two stages).**

| Stage | What is trained | Learning rate | Epoch budget | Early stopping |
|---|---|---|---|---|
| 1. Head | Backbone frozen. New sigmoid head only. Batch-norm stays in inference mode. | Adam, 1×10⁻³ | 15 | Validation loss, patience 4, restore best weights |
| 2. Fine-tune | Top 40 backbone layers unfrozen. Batch-normalization layers stay frozen. | Adam, 1×10⁻⁵ | 15 | Validation loss, patience 5, restore best weights |

Learning rate is also reduced on plateau (`ReduceLROnPlateau` on validation loss). The test split is never used to choose the model or the hyperparameters.

**Data augmentation, training images only.**

- Horizontal and vertical flip
- Random rotation of ±90° (`RandomRotation(0.25)`), reflect fill
- Random zoom from −15% to +25%
- Random translation of 10%
- Random brightness ±0.15
- Random contrast ±0.15
- Extra background augmentation: the leaf is cut out and pasted onto other backgrounds, so the classifier does not rely on the blue or purple photo sheet

**Decision rule used by the live application** (`predict.decide`, `HEALTHY_MIN_CONFIDENCE = 0.85`):

- If P(Healthy) ≥ 0.85, the label is Healthy and the confidence is P(Healthy).
- Otherwise the label is Damaged and the confidence is P(Damaged) = 1 − P(Healthy).

The offline test metrics in section 5 were computed at a **0.5** threshold (`evaluation_metrics.json`). Those 96.9% figures describe the model at 0.5. The deployed app is stricter: it calls a leaf Healthy only at 0.85 or above. State both facts in the paper so the operating point is not confused with the reported test accuracy.

### 2.2 Calamansi-leaf check (runs before the classifier)

The classifier was trained only on calamansi leaves, so its sigmoid would assign Healthy or Damaged to any image. A gate rejects images that are not calamansi leaves. An image is accepted only when **both** of the following checks accept it (`predict.CombinedGate`):

1. **Species check** — retrained on 19 October 2026 with lemon and orange leaves added as hard negatives.
2. **General check** — trained on 18 October 2026 on citrus, other plants, flowers, objects, people, and blank images.

Each check has the same three stages.

**Stage 1a. Logistic regression on frozen features.**

- Feature extractor: ImageNet MobileNetV2, classification head removed, weights frozen.
- Classifier: scikit-learn `LogisticRegression`, L2 regularization `C = 0.5`, `class_weight = "balanced"`, `max_iter = 5000`.
- Output: probability that the image is a calamansi leaf.

**Stage 1b. Novelty check (nearest-neighbour distance).**

- The calamansi training embeddings are reduced with **Principal Component Analysis (PCA)**, 128 components.
- Novelty = Euclidean distance, in that PCA space, to the nearest calamansi training example.
- The distance threshold is the **99.5th percentile** of distances of validation calamansi images. An image farther than that is rejected as unlike the training leaves.

Stage 1 accepts an image only when the logistic-regression probability is high enough **and** the novelty distance is small enough.

**Stage 2. Fine-tuned MobileNetV2.**

- Same backbone and head pattern as the health classifier: Dropout 0.3, sigmoid unit, binary cross-entropy, Adam.
- Stage 1 (head only) uses learning rate 1×10⁻³. Stage 2 unfreezes the top 40 layers, freezes batch-norm, and uses learning rate 1×10⁻⁵.
- Sample weights: damaged calamansi leaves are weighted more heavily so visible damage is not treated as “not calamansi”; other-citrus negatives are weighted more heavily so the network separates similar citrus leaves.
- The CNN probability threshold is set on validation data so that **at least 98% of validation photos of each class** (Healthy and Damaged separately) are kept.

**Deployed thresholds** (`backend/models/leaf_gate.json`):

| Check | Logistic-regression probability | Novelty distance | CNN probability |
|---|---|---|---|
| Species check | ≥ 0.0932 | ≤ 0.627 | ≥ 0.0683 |
| General check | ≥ 0.1141 | ≤ 0.627 | ≥ 0.0812 |

**Extra rejection rules that are not neural networks.**

| Rule | Method | Threshold |
|---|---|---|
| Blur | Variance of the Laplacian on a grayscale copy whose long side is at most 512 px | Reject if sharpness &lt; **8.158** (one quarter of the 1st percentile of validation calamansi photos, which was 32.63) |
| Region vote | If the whole photo fails, overlapping square windows are checked (50% and 70% of the short side, 50% overlap, at most 16 windows, each at least 224 px). Accepted regions are then classified and averaged, weighted by how clearly each window looks like a calamansi leaf. | At least **20%** of the windows must pass, and at least a minimum count of windows |
| Geometry | Non-square photos are **padded to a square**, then resized with bilinear interpolation. They are not stretched. | — |

### 2.3 Algorithms that were tried and not deployed

| Attempt | What was added | Why it was not used |
|---|---|---|
| EfficientNetB0 health classifier | Same recipe as MobileNetV2 | Same validation accuracy, higher loss, larger, slower. MobileNetV2 was kept. |
| Species-check round 2 (`backend/experiments/species_round2_patch.py`, weights in `backend/models/species_round2/`) | Real iNaturalist calamansi, lemon, lime, and orange plant photos in training, plus lemon cut-outs | Keeping 98% of the real calamansi validation photos forced the CNN threshold down to 0.007. Rejection of real other-citrus plants fell to 54% and rejection of objects fell to 80%. |

### 2.4 Preprocessing shared by training and the API

`predict.load_image` is used in both places:

1. Open the file with Pillow and apply EXIF orientation.
2. Convert to RGB.
3. Pad to a square (inference) and resize to 224 × 224 with bilinear interpolation.
4. Leave pixels in 0–255. Normalization lives inside the saved Keras model.

Accepted image types for upload: JPEG, PNG, BMP, WebP. Maximum upload size: **5 MB**.

---

## 3. Dataset

### 3.1 Source and what was removed

The photographs are a Roboflow export in the project root (`train/`, `valid/`, `test/`, each with `healthy/` and `damaged/`). `prepare_dataset.py` does not move or delete files. It writes `backend/outputs/splits.csv` and `backend/outputs/dataset_report.json`.

| Fact | Detail |
|---|---|
| Original files | 1,238 JPGs, all 416 × 416, all readable |
| Roboflow copies | 217 files in `train/healthy` end in `_aug`. They are rotated or flipped copies of other training photos and are excluded. Augmentation is done during training instead. |
| Removed as not calamansi | **150** white-background “damaged” images (`b--NNN-_png…`, `NN-p_png…`). Each is a pixel-identical copy of the public **Citrus Leaves** dataset (Rauf et al., 2019, Mendeley Data `3f83gxmv57`: orange and other citrus leaves from Pakistan), similarity ≥ 0.9999. Listed in `backend/dataset_exclusions.csv`. |
| Remaining genuine calamansi photos | **871** (469 Damaged, 402 Healthy), ratio about 1.17 : 1 |
| Exact duplicates | None |
| Near-duplicates | 484 pairs of burst shots of the same leaf, taken seconds apart |
| Background of the remaining photos | One leaf on the same blue or purple sheet |
| Possible label issues | One Damaged photo is visually close to neighbouring Healthy shots. `outputs/label_review_train.csv` lists photos where the model strongly disagrees with the folder label. |

Leaving the 150 citrus copies in would have taught the model two wrong things: other citrus leaves are “calamansi, damaged”, and a white background means damaged.

### 3.2 How the split was made

- A photograph, its `_aug` copy, and its burst-shot near-duplicates always stay in the same split.
- Near-duplicate rule: camera timestamps in the file name at most 30 seconds apart with a similar leaf crop, or a near-identical whole image. A plain image hash failed because the uniform blue sheet made unrelated leaves look the same.
- Groups are assigned **train / validation / test = 70 / 15 / 15**, stratified by class, random seed **42**.
- The original Roboflow folders leaked: 46 groups of near-duplicates were spread across train, valid, and test. The new split closes that leak. The test set is not used for training, model selection, or threshold selection.

| Split | Damaged | Healthy | Total |
|---|---|---|---|
| Train | 329 | 282 | 611 |
| Validation | 70 | 60 | 130 |
| Test | 70 | 60 | 130 |
| **Total** | **469** | **402** | **871** |

### 3.3 Public datasets used only as negatives or as tests

These are not part of the 871 calamansi photos.

| Dataset | Role |
|---|---|
| Citrus Leaves, Rauf et al. 2019, Mendeley `3f83gxmv57` | Negatives: other citrus leaves and citrus fruit. Also the source of the 150 excluded copies. |
| PlantVillage | Negatives: many crop-leaf species, orange and citrus leaves, and background images |
| TensorFlow Flowers | Negatives: flowers |
| Imagenette | Negatives: everyday objects |
| Caltech-101 | Negatives: objects |
| Labeled Faces in the Wild (LFW) | Negatives: people |
| BDLemonLeaf, Mendeley doi:10.17632/643f5bbc2t.6 | Hard negatives: lemon leaves (CC BY 4.0) |
| Comprehensive Lemon Leaf Disease Dataset, doi:10.17632/44nrn4593f.1 | Hard negatives: lemon leaves, healthy and diseased balanced (CC BY 4.0) |
| Orange Leaves HLB, Mexico, doi:10.17632/jgkh2jxbwt.1 | Hard negatives: orange leaves (CC BY 4.0). 1,031 lemon + 453 orange leaves were added for the 19 October species check. |
| iNaturalist photographs of calamansi, lemon, Key lime, Persian lime, makrut lime, and orange | **Test only.** 1,746 photos, research-grade (species confirmed by at least one other person). Licences CC0, CC BY, CC BY-SA, CC BY-NC. Credits in `backend/ood_data/inat/attributions.csv`. Of the calamansi photos, 140 were reviewed by eye as showing leaves clearly. |

---

## 4. Evaluation results to cite

### 4.1 Healthy / Damaged classifier

Independent test set, 130 images, threshold **0.5**, model `mobilenetv2-20261015-0651`. Evaluated 2026-10-15. Confusion-matrix rows are the actual class, columns are the prediction, order Damaged then Healthy.

| Class | Precision | Recall | F1-score | Support |
|---|---|---|---|---|
| Damaged | 97.14% | 97.14% | 97.14% | 70 |
| Healthy | 96.67% | 96.67% | 96.67% | 60 |
| **Overall** | | | **Accuracy 96.92%**, macro F1 0.969 | 130 |

- ROC AUC on the test set: **0.9864**
- Confusion matrix: Damaged 68 correct and 2 called Healthy; Healthy 2 called Damaged and 58 correct. **4** test images misclassified.
- Validation (130 images, used during training): accuracy 95.38%, ROC AUC 0.9969
- Train, measured without augmentation (611 images): accuracy 96.24%, ROC AUC 0.9944
- Overfitting check: train accuracy minus test accuracy = **−0.0068**. The report’s assessment is “small gap — no strong sign of overfitting”.

The same test leaves were also pasted onto new backgrounds and into branch-like clusters (a stress test, not a field test):

| Condition | n | Accuracy | ROC AUC |
|---|---|---|---|
| Original test photos (blue sheet) | 130 | 96.92% | 0.9864 |
| Single leaf on a new background | 260 | 89.62% | 0.9501 |
| Branch-like clusters | 200 | 99.00% | 0.9990 |

On new backgrounds, Damaged recall was 88.57% and Healthy recall was 90.83%. Before this retraining, the same leaves on new backgrounds scored 69.2%, with Healthy recall 36.7%.

The landing page figure **96.9% test accuracy, 130 independent test photos** is this test-set result.

### 4.2 Full pipeline (leaf check, then classifier)

Held-out images, after the 18 October gate update (`RESULTS.md` section 6, `evaluate_gate.py`). “Accepted and correctly classified” uses the health classifier on images the gate accepted.

| Images | Result |
|---|---|
| Calamansi test photos | 100% accepted; **96.9%** accepted and correctly classified |
| Branch-like clusters / leaves on new backgrounds | 99.5% / 91.2% accepted |
| Other citrus leaves (two datasets) / citrus fruit | 98.9% and 100% / 100% rejected |
| Other plant leaves / flowers | 99.6% / 100% rejected |
| Objects (Imagenette / Caltech-101) / people | 95.7% / 98.9% / 99.2% rejected |
| Blank backgrounds and noise | 99.6% rejected |

A later reweighting (damaged calamansi weighted ×3) kept calamansi acceptance at 100% / 100% and correct classification at 96.9%. Other-citrus rejection stayed 98.9% and 100%. Across 1,442 held-out negatives, false accepts rose from 13 (0.9%) to 20 (1.4%), mostly non-citrus leaves, flowers, and objects.

### 4.3 Species check (19 October 2026)

Same images in both columns (`evaluate_species.py`, `compare_species.py`).

| Images | Before | After the species check |
|---|---|---|
| The lemon-leaf photo that had been labelled Healthy at 99.2% | accepted | **rejected** |
| Calamansi test photos, Healthy / Damaged | 100% / 100% accepted | 100% / 100% accepted (96.9% correctly classified) |
| Lemon leaves (124) / orange leaves (66) wrongly accepted | 25.8% / 68.2% | **2.4% / 3.0%** |
| Blurred lemon or orange leaves | 95% accepted | 0% (rejected as too blurry) |
| Blurred calamansi photos | accepted | rejected as too blurry, not guessed |
| Real lemon / Key lime / Persian lime / makrut lime / orange **plants** wrongly accepted | 26 / 31 / 30 / 41 / 13% | 22 / 25 / 25 / 37 / 9% |
| Real calamansi plants with a clear leaf (47) | 40.4% accepted | 38.3% accepted |
| Calamansi leaves pasted on new backgrounds | 91.5% accepted | 86.9% accepted |
| Six real-world photos (branch with fruit, fruit only, screenshot, leaf) | 6/6 | 6/6 |

Reading those rows for the paper: on a **single leaf filling the frame**, lemon and orange leaves are rejected about 97–98% of the time. On **whole plants and branches** of other citrus, about one in four still passes, and more makrut-lime plants pass. Most real calamansi plant photos are also rejected. The check matches the instruction given to users (one leaf, close, in focus). It is not a field species identifier.

A leave-one-dataset-out experiment on an earlier gate (retrained without flowers, everyday objects, and people, then tested on them) rejected flowers 100%, everyday objects 99.3%, and people 100%, while still accepting 100% of calamansi test photos. That experiment was not repeated on the current combined gate.

### 4.4 Six-photo real-world spot check

`evaluate_realworld.py` on `backend/realworld_test/`: 6 of 6 behaved as expected, including a stock photo of a calamansi branch with fruit (accepted, Healthy 99.5%) and fruit-only crops (rejected). Six images are a spot check, not a field evaluation.

---

## 5. Technologies

Versions are the ones locked in `backend/requirements-lock.txt` and `frontend/package.json` for the machine this project was built on.

### 5.1 Machine learning and image processing

| Technology | Version | Use |
|---|---|---|
| Python | 3.12 | Training scripts and API. TensorFlow 2.19 supports 3.9–3.12. |
| TensorFlow | 2.19.0 | Training and inference |
| Keras | 3.15.1 | Model definition (bundled with that TensorFlow) |
| NumPy | 2.1.3 | Arrays, PCA distances, metrics |
| Pillow | 12.3.0 | Image open, EXIF, resize, Laplacian blur |
| scikit-learn | 1.9.1 | Logistic regression, PCA, and evaluation metrics |
| Matplotlib | ≥ 3.9 | Training curves and the confusion-matrix figure |

Hardware for the reported runs: **CPU only**. No GPU was used.

### 5.2 Web application

| Technology | Version | Use |
|---|---|---|
| FastAPI | 0.143.0 | REST API |
| Uvicorn | 0.54.0 | ASGI server, port 8000. The built React app is also served from this process. |
| python-multipart | ≥ 0.0.9 | Image upload |
| python-dotenv | ≥ 1.0 | `backend/.env` |
| HTTPX | 0.28.1 | Server-side calls to Supabase Auth and PostgREST. HTTP/1.1 pool with retries. |
| React | 18.3.1 | User interface |
| React Router | 6.28.0 | Pages |
| TypeScript | 5.6.3 | Frontend language |
| Vite | 5.4.11 | Frontend build. Development server port 5173. |
| Tailwind CSS | 3.4.17 | Styling |
| Recharts | 2.13.3 | Dashboard and report charts |
| Lucide React | 0.460.0 | Icons |
| Plus Jakarta Sans | 5.1.1, bundled | Font. It is not loaded from Google Fonts, so a blocked font server cannot blank the page. |
| pytest | ≥ 8.0 | API tests. They use a temporary local database, not Supabase. |

### 5.3 Data, accounts, and hosting of records

| Technology | Use |
|---|---|
| Supabase PostgreSQL | Detection history, profiles, security audit log |
| Supabase Storage | Private bucket `leaf-images`. Images only, 5 MB limit. The browser receives a signed URL that lasts one hour. |
| Supabase Auth (GoTrue) | Email and password hashes, 6-digit email codes. Codes are stored hashed, expire, are single-use, and are replaced when a new one is sent. |
| SQLite | Local fallback (`backend/data/`) when `SUPABASE_URL` and the service-role key are empty, or when `DB_BACKEND=local` |

The browser never receives a Supabase key. The FastAPI process holds the service-role key and talks to Supabase. The browser holds three cookies: `cl_at` (access token, HttpOnly), `cl_rt` (refresh token, HttpOnly, path `/api/auth`), and `cl_csrf` (CSRF token, readable by the page and sent back as `X-CSRF-Token`).

Row Level Security is enabled on `detection_logs` with no policies for the `anon` or `authenticated` roles, so the public API key cannot read or write that table. Predictions are written only by the backend, from output the model just computed.

### 5.4 Development and run environment

- Operating system used for development: Windows 10 / 11, PowerShell
- XAMPP is only the folder location (`htdocs`). The app does not run on Apache or PHP.
- One-time setup: `setup.ps1`. Start: `start.ps1`, which opens the app at `http://localhost:8000`.
- Frontend production build is emitted into the backend’s static files and served by Uvicorn.

---

## 6. System architecture

```text
Browser (React)
    |  HTTP, cookies, CSRF header, multipart image upload
    v
FastAPI  (auth, validation, prediction, history, reports, admin)
    |                         |
    |  image bytes            |  SQL and storage, service-role key
    v                         v
Predictor                     Supabase
  1. blur check               - Auth
  2. species gate  AND        - profiles
     general gate             - detection_logs
  3. MobileNetV2 health       - security_audit_logs
     (only if both gates      - leaf-images bucket
      accept)
```

Inference order inside `predict.predict_image`:

1. Reject the photo if Laplacian sharpness is below 8.158.
2. Pad to a square, resize to 224 × 224.
3. Run the combined gate on the whole photo.
4. If the whole photo fails, cut overlapping windows and accept only when enough windows pass the gate.
5. Run the Healthy / Damaged MobileNetV2 on the accepted view (or on the accepted windows, averaged).
6. Apply the 0.85 Healthy rule.
7. The API stores the result only after that. A rejected image is not stored.

---

## 7. Application functions

### 7.1 Pages

| Route | Who | Purpose |
|---|---|---|
| `/` | Public | Landing page: what the system does, test-accuracy figure, link to register |
| `/register`, `/login` | Public | Account creation and sign-in |
| `/verify-email` | Public | 6-digit signup code |
| `/forgot-password`, `/reset-password` | Public | 6-digit reset code, then a new password |
| `/app` | Signed-in user | Dashboard: counts, recent detections, charts |
| `/app/detect` | Signed-in user | Upload or capture a photo, see Healthy or Damaged, confidence, and the saved record |
| `/app/logs`, `/app/logs/:id` | Signed-in user | That user’s own history and one record |
| `/app/reports` | Signed-in user | Date range, class counts, average confidence, low-confidence count, daily series, CSV export |
| `/app/activity` | Signed-in user | That user’s own security events |
| `/app/settings` | Signed-in user | Model and leaf-check description |
| `/admin` | Administrator | Overview counts |
| `/admin/users` | Administrator | Accounts, role, suspend |
| `/admin/activity` | Administrator | Security audit log |
| `/admin/detections` | Administrator | All users’ detections |
| `/admin/account` | Administrator | Own account, including password change |

Roles are `user` and `admin`. A new account is always created as `user`. Account status is `active` or `suspended`.

### 7.2 API used by those pages

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Process and model load check |
| `POST /api/predict` | Upload one image. Returns the label or the invalid-image message. |
| `GET /api/detections` | Paged, filterable history |
| `GET /api/detections/{id}` | One record |
| `GET /api/stats` | Dashboard aggregates |
| `GET /api/reports` | Report for a date range |
| `GET /api/reports/export` | CSV of that range |
| `GET /api/model` | Metadata and offline metrics for the Settings page |
| `GET /api/images/...` | Signed or local image for a thumbnail |
| `/api/auth/*` | Register, verify, resend, login, refresh, logout, password change, forgot and reset, own activity |
| Admin routes in `backend/admin.py` | User list, role and status changes, all detections, audit log |

CSV columns: id, local timestamp, predicted class, confidence percent, P(Healthy), P(Damaged), original filename, model version.

### 7.3 Database tables

**`detection_logs`** — one row per accepted classification.

- `id` (uuid), `predicted_class` (`Healthy` or `Damaged`), `confidence`, `prob_healthy`, `prob_damaged`
- `image_path`, `original_filename` (≤ 255 characters), `model_version`, `created_at`
- `user_id` links the row to the account that uploaded it (added with the accounts migration)

**`profiles`** — one row per Auth user: full name, username (`^[a-z0-9_]{3,30}$`), role, account status, email verified time. A trigger creates the row when Auth creates the user. The trigger always sets role to `user`. Users cannot change their own role, status, or verification time.

**`security_audit_logs`** — event type, status (`success`, `failure`, `blocked`), hashed email, hashed IP, user id, metadata, time. Passwords, codes, and tokens are not written here.

---

## 8. Security controls

| Control | Setting |
|---|---|
| Password rules | 8–72 characters, one lowercase, one uppercase, one digit, one symbol, and it must not contain the email local-part or the username |
| Email verification | 6-digit code before the account can sign in |
| Resend cooldown | 60 seconds, at most 5 codes per hour per email |
| Wrong codes | 5 attempts per sent code, then a new code is required |
| Login lockout | 5 failures per email locks for 15 minutes; 30 failures per IP in 15 minutes also locks |
| Sessions | Access token about 1 hour. Refresh token 7 days (`AUTH_SESSION_DAYS`). |
| CSRF | Double-submit cookie on every state-changing `/api/` request |
| Cookies | `AUTH_COOKIE_SECURE` is false on localhost and must be true behind HTTPS |
| Suspended accounts | Rejected at login |
| Temporary admin password | `create_admin.py` sets `must_change_password`. The account cannot use the app until it is changed. Changing a password signs out other sessions. |
| Audit hashing | Email and IP are stored as HMAC-SHA256 prefixes, keyed from the service key unless `AUTH_HASH_SECRET` is set |

---

## 9. Scope, limitations, and sentences that belong in the paper

Use these as written facts, not as marketing claims.

- The task is binary classification of a calamansi leaf as Healthy or Damaged. Disease name, pest name, and severity are outside the model.
- Test accuracy **96.92%** and ROC AUC **0.9864** are on 130 held-out photographs of one leaf on the project’s blue or purple sheet, at a decision threshold of 0.5. They are not a field accuracy.
- The live app reports Healthy only when P(Healthy) ≥ 0.85. That rule is stricter than the 0.5 threshold used in the published test table.
- Every genuine training and test photo shows one leaf on the same sheet. Acceptance of real calamansi photographs taken on the tree, on a table, or with another phone was estimated with synthetic new backgrounds (about 87–91% accepted, depending on the gate version) and with a 47-photo reviewed iNaturalist subset (38.3% accepted). A larger set of verified field photos is still required.
- Other citrus is the hard case. Single lemon and orange leaves are rejected about 97–98% of the time after the species check. Whole plants of lemon, lime, and orange still pass roughly 9–37% of the time, highest for makrut lime. Calamansi is a mandarin × kumquat hybrid, and mandarin was not compared.
- No single-leaf lime dataset was found, so limes were tested only on plant photographs.
- About 1 in 90 other-citrus leaves from the original citrus datasets can still pass. Blurred photos are rejected rather than guessed, because blur removes the cues that separate calamansi from lemon or lime.
- The six-photo real-world check is a regression spot check (6/6), not a performance claim.
- Confidence is the model’s own probability, not a diagnosis and not a calibrated agronomic certainty beyond the ROC analysis above.
- The first model, trained while the 150 copied citrus images were still included, is archived in `backend/models/previous_v1/`. It reached 93.46% on a test set that included those copies and 91.87% on its blue-background photos. It is not the deployed model.

---

## 10. Reproducing the numbers

From `backend/`, with the virtual environment active. Seed 42 makes the split identical. Training on another CPU can move the scores slightly.

```powershell
python check_external_duplicates.py   # rebuilds dataset_exclusions.csv
python prepare_dataset.py             # splits.csv, dataset_report.json
python train_model.py                 # MobileNetV2 -> models\
python evaluate_model.py              # evaluation_metrics.json
python download_ood_data.py           # public negatives, about 1.6 GB
python train_gate.py                  # leaf_gate files
python calibrate_gate.py              # blur and region settings
python evaluate_gate.py               # gate_evaluation.json
python evaluate_species.py            # species_evaluation JSON and CSV
```

Raw artefacts for tables and figures:

| File | Put this in the paper as |
|---|---|
| `backend/outputs/dataset_report.json` | Dataset audit |
| `backend/outputs/splits.csv` | The split manifest |
| `backend/outputs/training_history.json`, `training_curves.png` | Learning curves |
| `backend/outputs/evaluation_metrics.json` | Test precision, recall, F1, AUC, confusion matrix |
| `backend/outputs/confusion_matrix.png` | Figure |
| `backend/outputs/classification_report.txt` | Classification report |
| `backend/outputs/misclassified_test.csv` | Error analysis |
| `backend/outputs/gate_evaluation.json` | Leaf-check acceptance and rejection |
| `backend/models/model_metadata.json` | Architecture, version, parameter count, validation loss |
| `backend/models/leaf_gate.json` | Gate thresholds |

---

## 11. Short paragraph that can open the paper’s methodology

The system is a web application for binary classification of a calamansi leaf photograph as Healthy or Damaged. A user upload is first tested for blur and then passed through two calamansi-leaf checks, each combining logistic regression on frozen ImageNet MobileNetV2 features, a PCA nearest-neighbour novelty score, and a fine-tuned MobileNetV2. Only an image accepted by both checks is classified. The classifier is a MobileNetV2 network pretrained on ImageNet, fine-tuned with binary cross-entropy and the Adam optimizer on 611 calamansi photographs (329 Damaged, 282 Healthy), with a 130-image validation set used for early stopping and a 130-image test set held out entirely. At a threshold of 0.5 the test accuracy is 96.92% and the ROC AUC is 0.9864. In the deployed application a leaf is labelled Healthy only when the predicted probability of Healthy is at least 0.85. The application is implemented in Python (FastAPI, TensorFlow 2.19) and React, and it stores accounts and detection history in Supabase.

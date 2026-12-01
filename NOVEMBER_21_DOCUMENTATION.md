# Web-Based Calamansi Leaf Damage Detection Using Image Classification

**Technical reference for the IEEE conference paper**

| Item | Value |
|---|---|
| Documentation date | 21 November 2026 |
| System described | Latest working implementation on this date |
| Document role | Primary technical reference. It is not a development log. |
| Evidence rule | Counts, thresholds, architectures, and metrics below are taken from executable source, model metadata, the split manifest, or a named evaluation artifact. Where a fact could not be confirmed, it is marked **NOT VERIFIED**. |

This document describes image classification of a whole photograph into one of two leaf conditions. It is not an object-detection system: the deployed models do not output bounding boxes, instance masks, or named disease lesions.

---

## 1. Project Overview

### 1.1 Title

**Web-Based Calamansi Leaf Damage Detection Using Image Classification**

The same title is the FastAPI application title (`backend/main.py`) and the signed-in interface title (`frontend/src/components/Layout.tsx`).

### 1.2 System description

The system is a web application in which an authenticated user submits a photograph. The server checks that the photograph is a readable image, rejects photographs that are too blurred to identify, and rejects photographs that do not pass a calamansi-leaf validation model. Photographs that pass are classified by a convolutional neural network as **Healthy** or **Damaged**. The decision uses a fixed probability rule: the leaf is reported Healthy only when the model’s probability of Healthy is at least 0.85. The result, both class probabilities, and the retained image are stored for that user’s history, statistics, and exportable reports. Administrators manage accounts and review activity across users.

### 1.3 Purpose

The purpose is to give a user a consistent, recorded classification of a calamansi leaf photograph, together with the two prediction scores and a short explanation of why the 85% rule produced that class.

### 1.4 Problem being addressed

Visual separation of healthy and damaged calamansi leaves depends on the person inspecting the leaf and on the quality of the photograph. A classifier trained only on calamansi leaves will still assign Healthy or Damaged to an unrelated photograph, because its output has no third “not a leaf” class. The system therefore places a leaf-validation stage in front of the condition classifier, and it applies an explicit probability rule so that a Healthy report requires strong evidence of the Healthy class.

### 1.5 Primary objectives

The implemented objectives, as expressed by the running application, are:

1. Accept a leaf photograph from a signed-in user, including a camera capture.
2. Reject images that cannot be verified as calamansi leaves, without storing a Healthy or Damaged label for them.
3. Classify an accepted photograph as Healthy or Damaged using the 85% Healthy-probability rule.
4. Show both class probabilities, the threshold, and a written explanation.
5. Store the result and support history, summaries, and CSV export.
6. Provide account registration, email verification, password recovery, and administrator controls.

### 1.6 Target users

Two roles exist in `public.profiles` (`supabase/migrations/002_auth_profiles.sql`):

- **user** — a signed-in account that classifies its own photographs and reads its own records.
- **admin** — an active administrator who can also review users, all detections, and security events.

The software does not define a further persona, such as a specific farm size or institution. Any such description for the paper is an author interpretation, not a coded user type.

### 1.7 Scope

In scope of the working system:

- Binary image classification of photographs that pass the calamansi-leaf check.
- Web upload and device-camera capture.
- Account security, per-user records, administrator review, charts, and CSV export.
- Local deployment of a React interface and a FastAPI service, with Supabase as the configured data store and SQLite as a fallback.

Out of scope of the working system:

- Object detection, leaf counting, and disease-name identification.
- Automatic treatment advice beyond the fixed inspection sentence shown for a Damaged result.
- A public classification service that runs without a signed-in, verified, active account.

### 1.8 Main capabilities

- Public information page, registration, email one-time-code verification, sign-in, and password reset.
- Leaf check, then Healthy/Damaged classification, with both probabilities stored.
- Personal dashboard, detection log, detection detail, activity view, reports, and settings.
- Administrator overview, user management, detection review, and security-activity review.
- Light and dark presentation of the same interface.

### 1.9 Expected benefits

A user receives the same decision rule on every photograph, can see the Healthy probability next to the required 0.85 level, and can return to a dated record. Invalid photographs are refused instead of being forced into a leaf class. Administrators can suspend an account and inspect security events without receiving passwords or verification codes in those events (`backend/auth.py`).

### 1.10 Limitations

The limitations supported by the current artifacts are stated in Section 16. In short: the task is binary; most source photographs are small studio exports; the leaf check still rejects a substantial share of the newly added outdoor validation photographs; and a full end-to-end score of the November classifier on the 130-image test set was not stored.

### 1.11 Classification categories

The only reported classes are **Healthy** and **Damaged** (`backend/config.py`, `CLASS_NAMES`). There is no inconclusive class. A photograph that fails leaf validation receives no class (`backend/predict.py`, `Prediction.predicted_class = None`).

---

## 2. Complete System Features

Features below are present as routes, API handlers, or interface components in the current source. A feature is not described as tested on 21 November 2026 unless an execution record exists. No such execution record was found (Section 15).

### 2.A Public features

| Feature | Implementation | Status |
|---|---|---|
| Landing page | Route `/` in `frontend/src/App.tsx`, page `frontend/src/pages/Landing.tsx` | Implemented. Describes upload, camera, dashboard, and CSV export. |
| System information on the landing page | Landing sections for the workflow and capabilities | Implemented as page content, not as a separate route. |
| Login | `/login` | Implemented. Generic failure text: “Incorrect email or password.” |
| Registration | `/register` | Implemented. Collects name, username, email, and password. |
| Email verification | `/verify-email` | Implemented. Six-digit style code entry (`CodeField` in `AuthShell.tsx`) sent through Supabase Auth. |
| Resend verification code | `POST` handler `resend_code` in `backend/auth.py` | Implemented, with cooldown and hourly cap. |
| Forgot password | `/forgot-password` | Implemented. The response does not reveal whether the email has an account. |
| Reset password | `/reset-password` | Implemented. |
| Theme choice on public pages | `ThemeProvider` and `ThemeToggle` | Implemented. |
| Interactive sign-in panel | `LeafStage` in `frontend/src/components/AuthShell.tsx` | Implemented on large screens (`lg`). Pointer-follow presentation, scan overlay, and reduced-motion handling. It does not submit the form. |

Signed-in users are redirected away from login and registration (`PublicOnly`).

### 2.B User features

All of the following require a signed-in, email-verified, active account. The page guard is `RequireAuth`; the API uses the same session (`backend/auth.py`, `current_user`).

| Feature | Route or endpoint | Status |
|---|---|---|
| User dashboard | `/app` | Implemented. Totals, period comparison, latest detection, and a trend chart (`frontend/src/pages/Dashboard.tsx`, `GET /api/stats`). |
| Image upload | `/app/detect`, `POST /api/predict` | Implemented. Drag-and-drop and file selection. |
| Camera capture | `/app/detect?camera=1` and the camera control in `Detector.tsx` | Implemented with `navigator.mediaDevices.getUserMedia`. An all-black frame is not submitted. If the camera is unavailable, the user is told to upload a file. |
| File validation | Client `frontend/src/lib/imageFile.ts`; server `POST /api/predict` | Implemented. See Section 12. |
| Leaf-image validation | `CombinedGate` in `backend/predict.py` | Implemented. Failure returns HTTP 422 and saves nothing. |
| Healthy/Damaged classification | `Predictor.decide` | Implemented. Healthy only if P(Healthy) ≥ 0.85. |
| Prediction scores and explanation | `ResultCard` in `Detector.tsx`; detail page `DetectionDetail.tsx` | Implemented. Shows the Healthy score, “Needs 85%”, both score bars, the threshold sentence, and, for Damaged, an instruction to inspect for spots, yellowing, or other damage. A clearer-photo sentence is added when the Damaged result is low-confidence or came from leaf regions. |
| Detection history | `/app/logs`, `GET /api/detections` | Implemented. Search, class filter, dates, and pagination. Users receive only their own rows. |
| Detection details | `/app/logs/:id` | Implemented. Another user’s identifier returns 404, not 403 (`backend/main.py`). |
| Reports | `/app/reports`, `GET /api/reports` | Implemented. Default range is seven days and is limited to one year. |
| CSV export | `GET /api/reports/export` | Implemented. Columns: id, local timestamp, class, confidence percent, both probabilities, filename, model version. |
| Account settings | `/app/settings` | Implemented tabs: Account, Preferences, About the model, System status. |
| Change password | `/change-password` and the account panel | Implemented. Other sessions are signed out; the current session remains (`backend/tests/test_admin.py` defines this case; execution on this date is **NOT VERIFIED**). |
| Own security activity | `/app/activity`, `GET /api/auth/activity` | Implemented. |
| Preferences | `frontend/src/lib/format.ts` | Implemented in the browser: chart window and page size. These are not server settings. |

The dashboard states that the system does not name a disease. That matches the two-class model.

### 2.C Administrator features

Administrator pages live under `/admin` and call `/api/admin`. Both the page and the API require `profiles.role = admin` and an active account.

| Feature | Status |
|---|---|
| Admin dashboard (`/admin`) | Implemented. Account counts, detection totals, and a trend (`backend/admin.py`, `overview`). The page states the 85% rule. |
| User management (`/admin/users`) | Implemented. Search, filter by status and role, edit full name and username, suspend, and delete. |
| Account suspension | Implemented. Suspension also sets a Supabase Auth ban. An administrator cannot suspend the account they are using. |
| User deletion | Implemented for non-administrator accounts. The API refuses to delete an administrator account and tells the operator to change that role in SQL first. |
| Role assignment | **Not available in the application UI or admin API.** `UserUpdate` has no role field. The migration comment says an administrator role is assigned with SQL. |
| Detection management (`/admin/detections`) | Implemented as search and review of detection records. No separate “edit the model label” operation was found. |
| Activity and security logs (`/admin/activity`) | Implemented. Filter by event type, status, search, and dates. Stored email and IP values are keyed hashes, not raw addresses (`backend/auth.py`). |
| Analytics | Implemented as overview counts and charts, plus the same report series used by the user reports. This is operational analytics, not a retraining console. |
| Admin settings (`/admin/account`) | Implemented. |

### 2.D Interface features

| Feature | Status |
|---|---|
| Light mode | Implemented. `darkMode: "class"` is off by default. Light tokens in `frontend/src/index.css` use background `#F8FAF7`, white cards, primary text `#1A2E22`, secondary text `#475569`, primary green `#166534`, and border `#D6E3DA`. |
| Dark mode | Implemented by the `dark` class on `<html>`. The choice is stored in `localStorage` under `theme`. Until the user chooses, the operating-system preference is followed (`frontend/src/lib/theme.tsx`). |
| Theme switch | `ThemeToggle` is available in the application shells. |
| Responsive layout | Implemented with Tailwind breakpoints. Side navigation is a drawer below the `lg` width and a fixed 232-pixel column from `lg` upward. |
| Visual theme | Botanical interface: cream and green surfaces, white cards, leaf and amber status colors, Plus Jakarta Sans. |
| Motion | Landing and authentication photographs use a scan overlay (`.scan-hud` in `index.css`). `prefers-reduced-motion: reduce` is handled. |
| Loading | Spinners and explicit camera-start and prediction-wait states (`ui.tsx`, `Detector.tsx`). |
| Errors | API errors are shown in the form or detector. An `ErrorBoundary` wraps the signed-in shells. Upload of a non-leaf returns the fixed invalid-image message. |
| Notifications | Toast and modal components exist (`frontend/src/components/Feedback.tsx`). |
| Accessibility measures present in source | Focus outline color `#166534` in light mode; icon buttons have accessible names where inspected (camera close, menu). A formal WCAG audit report was **NOT VERIFIED**. |

**Display discrepancy, for the paper.** Settings → About the model renders `evaluation_metrics.json` through `GET /api/model` (`frontend/src/components/ModelMetrics.tsx`). That file is produced by `evaluate_model.py`, which applies the `threshold` field inside `model_metadata.json`. The live classifier does **not** use that field. It uses `HEALTHY_MIN_CONFIDENCE` (`backend/config.py`, `backend/predict.py`). Section 9 therefore does not copy the accuracy shown on that settings screen. Authors should cite Section 9, not the settings panel, for the deployed decision rule.

---

## 3. Technologies Used

Versions below are the pins in `backend/requirements-lock.txt` (header: verified 15 October 2026, Windows, Python 3.12.10) and the exact versions in `frontend/package.json`. “Running system” means the web application that classifies a photograph. “Training and evaluation” means offline scripts.

| Technology | Actual version | Purpose | System component |
|---|---|---|---|
| React | 18.3.1 | User interface | Frontend, running system |
| React DOM | 18.3.1 | Browser rendering | Frontend, running system |
| TypeScript | 5.6.3 | Typed frontend source | Frontend toolchain |
| Vite | 5.4.11 | Development server and production build | Frontend toolchain |
| Tailwind CSS | 3.4.17 | Styling | Frontend, running system |
| React Router | 6.28.0 | Page routing | Frontend, running system |
| Recharts | 2.13.3 | Detection trend charts | Frontend, running system |
| lucide-react | 0.460.0 | Icons | Frontend, running system |
| Plus Jakarta Sans (`@fontsource/plus-jakarta-sans`) | ^5.1.1 | UI typeface, bundled locally | Frontend, running system |
| Python | 3.12.10, as recorded in the lock-file header | Backend and training runtime | Backend |
| FastAPI | 0.143.0 | HTTP API | Backend, running system |
| Starlette | 1.8.0 | FastAPI transport layer | Backend, running system |
| Uvicorn | 0.54.0 | ASGI server. Documented command: `uvicorn main:app --reload --port 8000` | Backend, running system |
| Pydantic | 2.14.1 | Request models | Backend, running system |
| python-multipart | 0.0.32 | File upload parsing | Backend, running system |
| HTTPX | 0.28.1 | Supabase Auth and REST calls | Backend, running system |
| python-dotenv | 1.2.4 | Server configuration | Backend, running system |
| TensorFlow | 2.19.0 | Model load, training, and inference | Running system and training |
| Keras | 3.15.1 | Model API used by the TensorFlow 2.19 install | Running system and training |
| NumPy | 2.1.3 | Arrays, gate math | Running system and training |
| Pillow | 12.3.0 | Image open, resize, sharpness | Running system and training |
| scikit-learn | 1.9.1 | Logistic regression and PCA in the leaf gate; metrics in evaluation scripts | Gate training; evaluation. The **saved** logistic-regression coefficients and PCA arrays are what inference uses. |
| Matplotlib | 3.11.2 | Training-curve and evaluation figures | Training and evaluation only |
| Supabase Python client | 2.32.0 | Database and storage when configured | Running system |
| supabase-auth | 2.32.0 | Dependency of the Supabase client. Application code calls the Auth REST API with HTTPX (`GoTrue` in `auth.py`). | Running system |
| PostgreSQL | Server version on the hosted project: **NOT VERIFIED** | Tables defined in `supabase/` | Running system when Supabase is configured |
| SQLite | Library bundled with Python 3.12 | Fallback detection store | Running system only when Supabase is not configured |
| pytest | 8.3.4 | Automated backend tests | Tests only. Not part of inference. |

No separate component library (for example a third-party design system) is installed. Cards, fields, dialogs, and tables are project components in `frontend/src/components/`.

Libraries present in the lock file but not imported by the application modules inspected for this document (FastAPI, prediction, training, and the React source) are treated as transitive dependencies. They are not listed as system components.

### 3.1 Development and deployment environment

| Item | Verified fact |
|---|---|
| Package verification host | Windows, Python 3.12.10, recorded 15 October 2026 in `requirements-lock.txt` |
| Application timezone | `Asia/Manila` unless `APP_TIMEZONE` is set (`backend/storage.py`) |
| Local API | Uvicorn, port 8000, as documented in the `backend/main.py` module docstring. A prior server log also shows `http://127.0.0.1:8000`. |
| Frontend in production mode | The API serves `frontend/dist` when that build exists (`backend/main.py`, frontend route). |
| Frontend in development | Vite script `npm run dev` (`frontend/package.json`). The dev-server port is **NOT VERIFIED** from an executed config file in this inspection. |
| Training hardware | Duration is stored. CPU model and GPU use are **NOT VERIFIED**. |
| GPU | **NOT VERIFIED.** No device log was stored with the 21 November 2026 training metadata. |

---

## 4. Machine Learning Type and Approach

### 4.1 What kind of artificial intelligence is used?

The classifying components are machine-learning models: a deep convolutional network for leaf condition, and a second convolutional network plus a linear classifier and a distance check for “is this a calamansi leaf?”. The web application around them is ordinary software.

### 4.2 Paradigm of the system as a whole

The system’s decision is **supervised**. Every model that assigns a label was trained with labels: Healthy or Damaged for the condition classifier, and calamansi versus not-calamansi for the leaf gate. Unsupervised calculations appear only as a preprocessing step inside the gate. They do not define the system’s learning type.

### 4.3 Is the primary classifier supervised or unsupervised?

**Supervised learning.**

`train_model.py` reads `label` from `backend/outputs/splits.csv` and fits the network to that label. The label set is Healthy and Damaged. No clustering algorithm assigns those two names.

### 4.4 Why that classification is appropriate

Supervised learning means the training target is known for each example. Here the target is the folder label recorded in the split manifest. The loss is binary cross-entropy between that label and the network output (`train_model.py`). That is the definition of supervised binary classification, not of unsupervised discovery of groups.

### 4.5 Does the system use deep learning?

**Yes.** Both the condition classifier and each leaf-gate CNN are multi-layer convolutional networks (MobileNetV2) trained by gradient descent.

### 4.6 Does it use convolutional neural networks?

**Yes.** MobileNetV2 is a CNN. It is loaded with `tf.keras.applications.MobileNetV2` in `train_model.py` and `train_gate.py`.

### 4.7 Does it use transfer learning?

**Yes.** Each CNN is created with `weights="imagenet"` and `include_top=False`. ImageNet weights initialize the convolutional backbone. A new one-unit sigmoid layer is trained for the project task.

### 4.8 Does it use fine-tuning?

**Yes, in the training procedure.** After the new head is trained with the backbone frozen, the training script unfreezes the top 40 backbone layers, leaves Batch Normalization layers frozen, and continues training at a lower learning rate (`train_model.py`, `train_gate.py`). The condition-model run completed both the head stage and the fine-tuning stage (Section 7). The artifact does not record which of the two stages supplied the weights that were finally kept. The selection rule in code is the lower validation loss.

### 4.9 Binary or multiclass?

**Binary classification** for leaf condition. The network has one sigmoid unit, not a softmax over many diseases (`train_model.py`, layer name `p_healthy`).

The leaf gate is also a binary decision, but its question is different: calamansi leaf versus not a calamansi leaf.

### 4.10 Image classification or object detection?

**Image classification.** The input is one preprocessed photograph or one square region, and the output is a probability. There is no detector head, no box regression, and no non-maximum suppression in the inference path (`backend/predict.py`).

### 4.11 Role of logistic regression

Logistic regression is **not** the Healthy/Damaged classifier.

It is stage 1 of each leaf gate. A frozen ImageNet MobileNetV2 extractor produces a 1,280-dimensional descriptor. That vector is L2-normalized. A logistic-regression model, saved as `coef` (shape 1,280) and `intercept`, converts it into a probability that the photograph belongs to the calamansi-leaf class (`LeafGate.check_batch` in `predict.py`; training in `train_gate.py` with `sklearn.linear_model.LogisticRegression`). This component is supervised: its training labels are calamansi versus the negative collections.

### 4.12 Role of PCA

Principal component analysis reduces the same 1,280-dimensional descriptor to 128 dimensions before the novelty check. The deployed arrays are `pca_mean` of length 1,280 and `pca_components` of shape 128 × 1,280 (`leaf_gate.npz` and `leaf_gate_general.npz`, inspected 21 November 2026).

PCA here is an **unsupervised** transformation fitted on calamansi descriptors. It does not assign Healthy or Damaged, and it does not by itself accept or reject an image. Its only job is to provide the space in which nearest-neighbor distance is measured.

### 4.13 Role of nearest-neighbor novelty detection

In that 128-dimensional space, inference computes the Euclidean distance from the photograph to the nearest stored calamansi exemplar (`bank`). The species bank and the general bank each contain 5,757 vectors of dimension 128. If the distance is greater than the stored cutoff, the photograph is rejected as “too different from every calamansi leaf the model was trained on” (`predict.py`).

This step is a distance rule against labeled calamansi exemplars. It is not a second Healthy/Damaged classifier. The cutoff used at deployment is the value saved in the gate file (Section 10), which the training script defines as a high percentile of validation calamansi distances (`NOVELTY_PERCENTILE = 99.5` in `train_gate.py`).

### 4.14 How the components work together

For one uploaded photograph:

1. Sharpness is measured. A blurred photograph stops here.
2. The species gate and the general gate each run logistic regression, novelty distance, and a fine-tuned MobileNetV2 leaf CNN.
3. The photograph must pass **both** gates.
4. If the whole photograph fails, overlapping square regions are tried. Enough regions must pass both gates.
5. Only then does the Healthy/Damaged MobileNetV2 run.
6. `decide` applies the 0.85 rule and returns one class.

```mermaid
flowchart TD
  photo[Photograph] --> sharp[Sharpness check]
  sharp -->|too blurred| reject[No class saved]
  sharp --> species[Species gate: logistic regression, PCA novelty, CNN]
  species --> general[General gate: logistic regression, PCA novelty, CNN]
  general -->|both pass| clf[MobileNetV2 Healthy or Damaged]
  general -->|whole photo fails| regions[Region vote]
  regions -->|enough regions pass| clf
  regions -->|not enough| reject
  clf --> rule["Healthy only if P(Healthy) >= 0.85"]
  rule --> store[Store class and both probabilities]
```

### 4.15 Learning paradigm of each component

| Component | Paradigm | Why |
|---|---|---|
| Healthy/Damaged MobileNetV2 | Supervised deep learning, with transfer learning and fine-tuning | Trained on Healthy/Damaged labels |
| Leaf-gate MobileNetV2 (species and general) | Supervised deep learning, with transfer learning and fine-tuning | Trained on calamansi versus not-calamansi |
| Logistic regression in each gate | Supervised linear classification | Trained on the same leaf versus non-leaf labels |
| PCA | Unsupervised dimensionality reduction | Fit without using the Healthy/Damaged label; used only to compute distance |
| Nearest-neighbor cutoff | Distance rule on calamansi exemplars | Compares a new descriptor with stored calamansi descriptors; the cutoff was chosen from validation distances |

---

## 5. Machine Learning Models Used

The API loads one condition classifier and two leaf gates. `model_metadata.json` names only MobileNetV2. EfficientNetB0 exists in `train_model.py` as an optional training candidate. It is **not** the deployed model: the active metadata `candidates` array contains only `mobilenetv2`, and the loaded file is `calamansi_mobilenetv2.keras`. No MobileNetV3 weights are referenced.

### 5.1 Healthy/Damaged classifier

| Item | Verified value | Source |
|---|---|---|
| Name | Calamansi MobileNetV2 condition classifier | `model_metadata.json` |
| File | `backend/models/calamansi_mobilenetv2.keras` | metadata `model_file` |
| Version | `mobilenetv2-20261121-1141` | metadata |
| Trained at | 2026-11-21T11:41:25Z | metadata |
| Architecture | MobileNetV2, ImageNet initialization, global average pooling, dropout 0.30, one sigmoid unit | `train_model.py` `build_model` |
| Purpose | P(Healthy) for a photograph that already passed the leaf check | `predict.py` |
| Learning paradigm | Supervised transfer learning | Section 4 |
| Parameters | 2,259,265 | metadata `candidates[0].params` |
| Input | 224 × 224 × 3, values 0–255. Inside the model, Rescaling maps them to the MobileNetV2 range. | metadata; `build_model` |
| Output | One sigmoid value = P(Healthy). P(Damaged) = 1 − P(Healthy). | metadata `output`; `predict.py` |
| Loss | Binary cross-entropy | `train_model.py` |
| Optimizer | Adam, learning rate 0.001 for the head, then 0.00001 for fine-tuning | `train_model.py` defaults. The metadata file does not repeat the learning rates. |
| Epochs completed | 30 recorded loss values; fine-tuning starts at epoch index 15, so 15 head epochs and 15 fine-tuning epochs | `training_history.json` |
| Early stopping | Enabled, patience 4 during the head and 5 during fine-tuning, best weights restored | `train_model.py`. The run reached the epoch caps, so early stopping did not end it early. |
| Batch size | Script default 32. The metadata does not store the batch size. | `train_model.py` |
| Dropout | 0.30 | `build_model` |
| Fine-tuning | Top 40 layers trainable; Batch Normalization stays frozen; backbone Batch Normalization remains in inference behavior (`training=False`) | `train_model.py` |
| Class weights | Damaged 0.9477339181286549; Healthy 1.0583673469387755 | metadata |
| Photographs those weights refer to | The weights equal n / (2 × class count) for 1,368 Damaged and 1,225 Healthy images (2,593 images). That is the original training split plus background variants, not the 781 original training photographs alone. | Formula in `train_one`; counts implied by the saved weights |
| Checkpoint rule | Lowest validation loss, then higher validation accuracy on a tie | `train_model.py` |
| Selection metrics stored | Validation loss 0.1226; validation AUC 0.9913 | metadata `validation` |
| Training duration | 49.6 minutes | metadata `train_minutes` |

The Keras validation accuracy stored beside that loss is a training-selection statistic. It is not the accuracy of the 85% application rule, so it is not reported in Section 9.

**Why this architecture is the one in service.** The project trains MobileNetV2 by transfer learning on a few hundred original photographs per class, with a single sigmoid output matched to a two-class task. The network that was saved is the one selected by validation loss. On the 130 held-out test photographs, under the same 85% rule the application uses, it produced the results in Section 9 (accuracy 0.8769, ROC AUC 0.9905). Those figures are the empirical support for the deployed network. This document does not claim that another architecture was compared in the 21 November 2026 run: the metadata candidate list contains only this MobileNetV2 model.

### 5.2 Species leaf-validation model

| Item | Verified value | Source |
|---|---|---|
| Files | `backend/models/leaf_gate.npz`, `leaf_gate_extractor.keras`, `leaf_gate_cnn.keras` | `leaf_gate.json` |
| Last recorded update of the threshold file | 2026-10-19T05:04:48Z | `leaf_gate.json` |
| Purpose | Accept or reject a photograph as a calamansi leaf, with emphasis on other citrus | `leaf_gate.json` `species_check` |
| CNN | MobileNetV2, ImageNet initialization, dropout 0.30, sigmoid `p_calamansi_leaf` | `train_gate.py` `train_cnn` |
| CNN loss / optimizer | Binary cross-entropy; Adam 0.001 then 0.00001; top 40 layers; Batch Normalization frozen | `train_gate.py` |
| CNN epochs actually completed for this file | **NOT VERIFIED.** Script defaults are 4 head epochs and 8 fine-tuning epochs. The gate JSON does not store the epoch count. | `train_gate.py` |
| Logistic regression | Supervised, `C = 0.5` in the trainer, `class_weight="balanced"`, on 1,280-D L2-normalized features | `train_gate.py`; deployed `coef` shape (1280,) |
| PCA | 128 components of the 1,280-D descriptor | deployed `pca_components` shape (128, 1280) |
| Exemplar bank | 5,757 vectors in 128 dimensions | deployed `bank` |
| Stage-1 probability cutoff | 0.0931541696190834 (reported as 0.0932) | `leaf_gate.npz`; `leaf_gate.json` |
| Novelty-distance cutoff | 0.6270126104354858 (reported as 0.627) | same |
| Stage-2 CNN cutoff | 0.06829345226287842 (reported as 0.0683) | same |
| CNN parameter count | **NOT VERIFIED** as a stored integer. The construction matches Section 5.1’s head, but this document does not copy 2,259,265 onto the gate file without a saved count. | |

### 5.3 General leaf-validation model

| Item | Verified value | Source |
|---|---|---|
| Files | `leaf_gate_general.npz`, `leaf_gate_general_extractor.keras`, `leaf_gate_general_cnn.keras` | `leaf_gate.json` |
| Recorded training description | 18 October 2026; negatives include other citrus, plants, flowers, objects, people, and blank images | `leaf_gate.json` |
| Purpose | The second vote. A photograph must pass this gate and the species gate. | `CombinedGate` |
| Architecture | Same pattern as Section 5.2 | `LeafGate` loads either prefix |
| Stage-1 probability cutoff | 0.11405373364686966 (reported as 0.1141) | `leaf_gate_general.npz` |
| Novelty-distance cutoff | 0.6270126104354858 | same |
| Stage-2 CNN cutoff | 0.08119405061006546 (reported as 0.0812) | same |
| PCA and bank | 128 components; bank shape (5757, 128) | same |

An experiment directory named in `leaf_gate.json` as not used is not loaded by `CombinedGate`. It is not part of the deployed system.

### 5.4 What is not a separate deployed model

Logistic regression, PCA, and the nearest-neighbor bank are saved inside the two `.npz` gate files. They are not additional `.keras` classifiers. There is no third condition model.

---

## 6. Updated Dataset Information

### 6.1 Original source

`backend/config.py` identifies the studio photographs as the Roboflow export in the project folders `train/`, `valid/`, and `test/`, each with healthy and damaged class folders. A Roboflow project URL was **NOT VERIFIED** in the executable configuration.

`prepare_dataset.py` does not move or delete those files. It writes `backend/outputs/splits.csv` and `backend/outputs/dataset_report.json`.

### 6.2 Latest inventory

Inspected from `splits.csv` on 21 November 2026 (1,071 data rows) and checked against `dataset_report.json` (`generated_at` 2026-11-21T10:47:07Z; `split_counts`).

| Dataset split | Healthy | Damaged | Total | Percentage of 1,071 |
|---|---:|---:|---:|---:|
| Training | 367 | 414 | 781 | 72.92% |
| Validation | 75 | 85 | 160 | 14.94% |
| Test | 60 | 70 | 130 | 12.14% |
| **All source photographs in the manifest** | **502** | **569** | **1,071** | **100%** |

Healthy is 46.87% of the manifest and Damaged is 53.13%. The report’s imbalance ratio is 1.13, which matches 569 / 502.

These 1,071 rows are the source photographs used to build the deployed classifier’s training and validation sets and to evaluate the test set. They exclude 217 Roboflow `_aug` copies in healthy training (`include_roboflow_aug_in_train`: false).

### 6.3 Newly added photographs

The manifest contains **200** file paths matching the newly added cellphone photographs (`Messenger_creation`, Android `.trashed-` copies of those Messenger files, or `images (` names). Their split assignment is:

| Placement | Healthy | Damaged | Total |
|---|---:|---:|---:|
| Training | 85 | 85 | 170 |
| Validation | 15 | 15 | 30 |
| Test | 0 | 0 | 0 |
| **Total** | **100** | **100** | **200** |

None of the 200 paths is in the test split. The report’s split strategy string is: “existing folders, test files kept identical to the pre-field split; 200 new photos appended to train/val”.

The deployed model’s `train_counts` are Damaged 414 and Healthy 367. Those are exactly the training row counts above. **Retraining after the dataset update did occur.** The classifier version `mobilenetv2-20261121-1141` was trained at 11:41 UTC on 21 November 2026, after the report timestamp of 10:47 UTC the same day.

The leaf-gate files were not given a new timestamp on 21 November 2026. Their recorded update remains 19 October 2026 (Section 5.2). The new photographs are included in the condition classifier’s manifest. They were **not** used to replace the deployed leaf-gate files.

### 6.4 Other inventory figures

| Item | Value | Source |
|---|---|---|
| Files seen on disk by the dataset report | 1,438 | `dataset_report.json` `files_found` |
| Readable images, including augment copies | 1,288 | `readable_images` |
| Unreadable files | none listed | `problem_files` |
| Roboflow augment copies excluded from training | 217, all Healthy | `roboflow_aug_copies` |
| Excluded as non-calamansi | 150 | `excluded_non_calamansi` |
| Reason for the 150 | Pixel-identical copies of the public Citrus Leaves dataset, Mendeley `3f83gxmv57` (Rauf et al., 2019), listed in `backend/dataset_exclusions.csv` | dataset report |
| Unique source photographs | Damaged 569, Healthy 502 | report, and the 1,071-row manifest |
| Exact duplicate hashes | 0 | report |
| Recorded image sizes among 1,288 readable files | 1,088 at 416×416; 184 at 3024×4032; 12 at 4032×3024; 3 at 480×640; 1 at 480×639 | `image_sizes` |
| Background labels in the report | Damaged: 463 blue, 106 other. Healthy: 401 blue, 101 other. | `background_by_class` |

The folder totals printed by the report are larger than 1,071 because they include the 217 augment copies and because Windows treats `healthy` and `Healthy` as one directory. The authoritative training manifest is `splits.csv`, not a raw folder recount.

### 6.5 Formats, preprocessing, augmentation, and leakage controls

| Topic | What the current code does |
|---|---|
| Dataset file types | `.jpg`, `.jpeg`, `.png`, `.bmp`, `.webp` (`config.py`) |
| Web upload types | JPEG, PNG, WEBP, including MPO multi-picture JPEG (`main.py`) |
| Preprocessing | EXIF orientation, RGB, pad to a square using the border color, bilinear resize to 224×224, values left in 0–255 (`model_metadata.json`, `pad_to_square`) |
| Training augmentation | Random horizontal and vertical flip, rotation, zoom, translation, brightness, and contrast, training split only (`augmenter` in `train_model.py`) |
| Extra training images | Up to 2 composites of each training leaf on a new background, plus up to 600 branch-like clusters. Validation uses up to 1 composite and up to 100 clusters. | 
| Actual expanded training count | 2,593 images (1,368 Damaged, 1,225 Healthy), derived from the saved class weights and the weight formula. A line-by-line log of how many composites failed to build was **NOT VERIFIED**. |
| Duplicate handling | Exact hash duplicates: 0. Near-duplicate pairs are listed in the dataset report. Augment copies are excluded. |
| Group-aware manifest | `splits.csv` columns are `filepath`, `label`, `split`, `group`, `original_split`. The written strategy keeps the existing test files in the test split and appends the 200 new photographs to training and validation. |
| Leakage control for the reported test set | The 130 test rows contain none of the 200 new files. Test images are not loaded by `train_model.py`, which loads only `train` and `val`. |
| Class balance | Training uses inverse-frequency class weights on the expanded set (Section 5.1). The source manifest remains moderately imbalanced (569 Damaged, 502 Healthy). |
| Quality control that is implemented | Exclusion list for the 150 non-calamansi copies; removal of Roboflow augment copies from the manifest; unreadable-file report (empty); blur rejection at inference; leaf gates. |

The dataset report notes that an automatic near-duplicate regrouping was not the split that was kept, and that `splits.csv` retains every original test file in the test split. The test count of 130 (70 Damaged, 60 Healthy) is the count in the current manifest.

---

## 7. Model Training Procedure

The procedure below is the one coded in `train_model.py` and the one whose outputs match `model_metadata.json` and `training_history.json` for version `mobilenetv2-20261121-1141`.

1. **Dataset preparation.** `prepare_dataset.py` writes `splits.csv`. The file used for this model contains the counts in Section 6, including the 200 new photographs outside the test split.
2. **Image preprocessing.** Each manifest image is opened, EXIF-rotated, converted to RGB, padded to a square, and resized to 224×224 (`load_image`).
3. **Data augmentation.** On-disk Roboflow augment copies are not in the manifest. During training, the Keras augmentation sequence in Section 6 is applied to training batches only.
4. **Dataset splitting.** The trainer does not resplit. It reads the `train` and `val` rows. The `test` rows are unused until evaluation.
5. **Pretrained initialization.** MobileNetV2 is created with ImageNet weights and without its original classifier.
6. **Feature extraction stage.** The backbone is frozen. Only the new dropout and sigmoid layer learn, at Adam learning rate 0.001, for up to 15 epochs.
7. **Classification head.** One dense unit, sigmoid, binary cross-entropy, class weights as stored in the metadata.
8. **Fine-tuning.** The top 40 layers are unfrozen, Batch Normalization stays frozen, and training continues at Adam learning rate 0.00001 for up to 15 epochs. The history file shows that this second stage started at epoch 15 and that 30 epochs of loss were recorded.
9. **Optimizer.** Adam, with the two learning rates above. `ReduceLROnPlateau` can multiply the learning rate by 0.3 after 2 epochs without validation-loss improvement, down to 0.0000001.
10. **Loss.** Binary cross-entropy between the Healthy label and P(Healthy).
11. **Validation.** The validation split, plus its background variants when background augmentation is on, is used for loss, accuracy, and AUC. Background augmentation is `true` in the metadata.
12. **Early stopping.** Patience 4 (head) and 5 (fine-tuning), monitored on validation loss, with the best weights restored. This run recorded the full 15 + 15 epochs.
13. **Learning-rate scheduling.** Plateau reduction as in step 9. No separate warmup schedule is coded.
14. **Checkpointing.** `ModelCheckpoint` writes the best validation-loss weights to `backend/models/calamansi_mobilenetv2.keras` during training.
15. **Final selection.** If fine-tuning does not improve validation loss, the script keeps the frozen-backbone weights. The metadata does not say which stage won. It does say the retained validation loss is 0.1226 and the retained validation AUC is 0.9913.

### 7.1 Hyperparameters of the completed run

| Hyperparameter | Value |
|---|---|
| Architecture | MobileNetV2 |
| Input | 224 × 224 × 3 |
| Pretrained weights | ImageNet |
| Head epochs completed | 15 |
| Fine-tuning epochs completed | 15 |
| Fine-tuning depth | 40 layers (script default; not separately logged) |
| Batch size | 32 (script default; not separately logged) |
| Head learning rate | 0.001 |
| Fine-tuning learning rate | 0.00001 |
| Minimum learning rate | 0.0000001 |
| Loss | Binary cross-entropy |
| Dropout | 0.30 |
| Class weights | Damaged 0.9477339181286549; Healthy 1.0583673469387755 |
| Background augmentation | On |
| Expanded training images | 2,593 (1,368 Damaged, 1,225 Healthy), from the weight formula |
| Random seed | 42 (`config.py`) |
| Duration | 49.6 minutes |
| Device | **NOT VERIFIED** |

---

## 8. Current Classification Threshold

### 8.1 The rule in force

`HEALTHY_MIN_CONFIDENCE` defaults to **0.85** (`backend/config.py`). `Predictor.decide` implements:

- if P(Healthy) ≥ 0.85, the reported class is **Healthy**, and the stored confidence is P(Healthy);
- otherwise the reported class is **Damaged**, and the stored confidence is P(Damaged) = 1 − P(Healthy).

The probabilities themselves are not changed by this rule. Only the reported class and the confidence attached to that class change.

This constant is what `POST /api/predict` returns as `healthy_min_confidence`. The detection page, the result card, the detail page, the dashboard, and the admin overview all state the 85% rule. Migration `003_healthy_85_rule.sql` updates older stored rows so that a row saved as Healthy with P(Healthy) below 0.85 becomes Damaged, without changing the stored probabilities. The SQLite fallback applies the same update (`storage.py`).

### 8.2 What the two probabilities mean

The network’s single sigmoid unit is P(Healthy), the probability of class index 1 (`config.py`). P(Damaged) is the complement, so the two numbers add to 1. A sigmoid output of 0.80 means the model assigns 80% to Healthy and 20% to Damaged. Under the application rule that photograph is Damaged, because 0.80 is below 0.85, and the stored confidence is 0.20.

### 8.3 Why a threshold is used

A sigmoid by itself is a probability, not a class name. Some cutoff is required to turn P(Healthy) into Healthy or Damaged. The cutoff implemented for users is 0.85 on P(Healthy), not a comparison of which probability is larger. A photograph can have P(Damaged) greater than P(Healthy) and still be decided by the same rule, and a photograph can have P(Healthy) above one half and still be reported Damaged when P(Healthy) is below 0.85.

The 85% figure is a **decision cutoff on one photograph**. It is not an accuracy. An accuracy of 85% would mean that 85 of every 100 labeled test photographs were correct. Those are different quantities. Section 9 reports accuracy separately.

### 8.4 What the interface shows

The result card shows:

- the class name, Healthy Leaf or Damaged Leaf;
- the Healthy score as a percentage, with the text “Needs 85%”;
- both prediction scores, with a mark on the Healthy bar at 85%;
- for Healthy: “The Healthy prediction reached the required 85% threshold, so this leaf is classified as Healthy.”
- for Damaged: “The Healthy prediction did not reach the required 85% threshold. Based on the system's classification criteria, this leaf is classified as Damaged.”
- for Damaged, an inspection sentence. If `low_confidence` is true or the analysis used leaf regions, it adds a request for a clearer photograph.

`low_confidence` is true when the **confidence of the reported class** is below 0.70 (`LOW_CONFIDENCE_THRESHOLD`, `backend/main.py`). Because a Healthy decision already requires confidence of at least 0.85, a Healthy result is never marked low-confidence. A Damaged result is low-confidence when P(Damaged) < 0.70, which is when P(Healthy) is still above 0.30 but below 0.85.

### 8.5 Effect of the threshold

Raising the Healthy requirement toward 1 increases the number of leaves reported Damaged, including healthy leaves whose P(Healthy) falls short of 0.85. It does not change the network’s probabilities. The test-set consequences of this specific cutoff are the Section 9 counts, not a guarantee that 85% of leaves will be correct.

### 8.6 A metadata field that does not control the application

`model_metadata.json` still contains a `threshold` field written by `train_model.py`. `evaluate_model.py` reads that field. `config.py` states that this metadata decision point is not used by the application. Live classification uses only `HEALTHY_MIN_CONFIDENCE`. Metrics produced by `evaluate_model.py` are omitted from Section 9 for that reason. The settings screen that displays them should not be used as the paper’s result table.

The SQL comment on `detection_logs.confidence` says the stored confidence is always at least one half. That comment does **not** match `decide`. A Damaged decision stores 1 − P(Healthy), which is below one half whenever P(Healthy) is below 0.85 and above one half. The actual column constraint allows any value from 0 to 1 (`supabase/schema.sql`).

---

## 9. Latest Model Evaluation Results

### 9.1 Which result is current

The evaluation that applies the **0.85** rule to the deployed classifier on the held-out test manifest is `backend/outputs/field_retrain_eval.json`, object `test_0.85`.

| Check | Result |
|---|---|
| Model the metrics must describe | `mobilenetv2-20261121-1141` |
| Test images | 130, equal to the current test split (70 Damaged, 60 Healthy) |
| Decision rule inside that object | P(Healthy) ≥ 0.85, confirmed by the confusion-matrix arithmetic below |
| File embeds the model version string | **No.** The file has no `model_version` field. |
| Why it is still the matching result | It is the stored 0.85-rule evaluation of the test split after the 21 November training. The 130-image support matches the current test split. ROC AUC 0.9905 is the ranking quality of those probabilities. |

`evaluation_metrics.json` was written later the same day (`evaluated_at` 2026-11-21T13:51:01Z) and does name `mobilenetv2-20261121-1141`, but it was produced by `evaluate_model.py` using the metadata decision point rather than `HEALTHY_MIN_CONFIDENCE`. Its accuracy is not the deployed rule and is not repeated here.

Training-set accuracy under the 85% rule: **NOT VERIFIED.**

Accuracy of the full 160-image validation split under the 85% rule: **NOT VERIFIED.**

### 9.2 Held-out test set under the 85% rule

| Evaluation metric | Latest verified result |
|---|---|
| Accuracy | 0.8769 (114 / 130) |
| Healthy precision | 0.9783 |
| Damaged precision | 0.8214 |
| Healthy recall | 0.7500 (45 / 60; the file stores 0.75) |
| Damaged recall | 0.9857 (69 / 70) |
| Healthy F1-score | 0.8491 |
| Damaged F1-score | 0.8961 |
| Macro F1-score | 0.8726 |
| Weighted F1-score | 0.8744, calculated from the two F1-scores and their supports: (0.8961 × 70 + 0.8491 × 60) / 130. The file does not store this number. |
| ROC AUC | 0.9905 |
| Correct predictions | 114 |
| Incorrect predictions | 16 |
| Test samples | 130 |

Rows of the confusion matrix are the actual class. Columns are the predicted class. Order is Damaged, then Healthy, which is index order in `CLASS_NAMES`. This orientation is verified by the rates: Damaged recall 69/70 = 0.9857 and Healthy recall 45/60 = 0.75.

|  | Predicted Damaged | Predicted Healthy |
|---|---:|---:|
| **Actual Damaged** | 69 | 1 |
| **Actual Healthy** | 15 | 45 |

Reading the matrix: 69 damaged leaves were called Damaged and 1 damaged leaf was called Healthy. 45 healthy leaves were called Healthy and 15 healthy leaves were called Damaged. The 85% rule is strict about Healthy, so the main error is healthy leaves reported as Damaged. The opposite error, a damaged leaf reported as Healthy, happened once in these 130 photographs.

### 9.3 Newly added validation photographs, classifier only

`field_retrain_eval.json` object `field_val_classifier_0.85` evaluates **30** photographs at the 0.85 rule: the 15 Healthy and 15 Damaged validation photographs added with the cellphone set. This is not the 130-image test score. These 30 rows sit in the validation split, which `train_model.py` uses for checkpoint selection, so they are not an independent test.

| Metric | Result on these 30 |
|---|---|
| Accuracy | 0.9667 (29 / 30) |
| Damaged precision / recall / F1 | 0.9375 / 1.0000 / 0.9677 |
| Healthy precision / recall / F1 | 1.0000 / 0.9333 / 0.9655 |
| Macro F1 | 0.9666 |
| ROC AUC | 0.9956 |
| Confusion matrix (actual × predicted, Damaged then Healthy) | [[15, 0], [1, 14]] |

All 15 damaged photographs were called Damaged. Of the 15 healthy photographs, 14 were called Healthy and 1 was called Damaged.

### 9.4 What the measures mean

- **Accuracy** is the fraction of labeled photographs whose reported class matched the manifest label. On the test set that fraction is 114/130.
- **Precision** for a class is the fraction of photographs reported as that class that truly belong to it. Healthy precision 0.9783 means that when the system reported Healthy, it was almost always a healthy leaf in this test set (45 of 46 Healthy reports).
- **Recall** for a class is the fraction of the true members of that class that the system found. Healthy recall 0.75 means 15 of 60 healthy test leaves were reported Damaged.
- **F1-score** is the harmonic mean of precision and recall for one class. Macro F1 averages the two class F1-scores without weighting by class size. Weighted F1 weights them by the 70 and 60 supports.
- **ROC AUC** measures how well P(Healthy) ranks healthy leaves above damaged leaves, across cutoffs. It is not itself a cutoff. The test AUC is 0.9905.
- **The confusion matrix** counts every agreement and every swap between the two classes. It shows that the remaining test errors are mostly healthy leaves placed in Damaged.

### 9.5 What the test result indicates

On photographs held out of training, the November classifier’s P(Healthy) ranks the two classes strongly (AUC 0.9905). After the application’s 0.85 cutoff, 87.69% of the 130 test photographs match their labels. The cutoff prefers not to call a leaf Healthy unless the Healthy probability is high: damaged-leaf recall is 0.9857, while healthy-leaf recall is 0.7500. That pattern is expected from the rule in Section 8, and it is a property of this test set, not a promise about future photographs.

The 29/30 score on the new validation photographs is evidence that the retrained classifier can label those outdoor validation images when the leaf gate is bypassed. It is the wrong number to quote as the system’s test accuracy.

---

## 10. Calamansi Leaf Validation System

### 10.1 Pipeline

The order in `predict_image` is:

1. **Format.** The upload must be a non-empty JPEG, PNG, or WEBP (MPO allowed), at most 5 MB, and must open in Pillow (`main.py`). A corrupt file returns HTTP 422.
2. **Sharpness.** Variance of the Laplacian on a grayscale image whose long side is at most 512 pixels (`sharpness`). If the score is below **8.158**, the photograph is rejected as too blurry to verify. No class is guessed.
3. **Whole-photograph gates.** Species gate and general gate. Each must pass all three of its checks:
   - logistic-regression probability ≥ its stage-1 cutoff;
   - nearest-exemplar distance ≤ 0.627;
   - fine-tuned MobileNetV2 leaf probability ≥ its CNN cutoff.
4. **Region analysis, only if the whole photograph fails.** Overlapping squares at 50% and 70% of the short side, 50% overlap, at most 16 windows, skipping windows that would be smaller than 224 pixels (`leaf_regions`). A region must pass both gates. At least **2** regions must pass, and the passing fraction must be at least **0.20** (`MIN_LEAF_REGIONS`, `min_region_fraction`).
5. **Classification.** Accepted regions are classified by the condition model and averaged with weights equal to each region’s gate score. The 0.85 rule is then applied.
6. **Rejection.** If the photograph still fails, the API returns HTTP 422 with the message “Invalid Image: This image could not be verified as a calamansi leaf. Please upload a clear photo of a calamansi leaf.” Nothing is inserted into `detection_logs`.

Novelty failure uses the reason “too different from every calamansi leaf the model was trained on”. Any other failed probability check uses “does not look like a calamansi leaf”.

### 10.2 Active cutoffs

| Check | Species gate | General gate |
|---|---:|---:|
| Logistic-regression probability | ≥ 0.0932 | ≥ 0.1141 |
| Novelty distance | ≤ 0.627 | ≤ 0.627 |
| Fine-tuned MobileNetV2 probability | ≥ 0.0683 | ≥ 0.0812 |
| Sharpness, shared | ≥ 8.158 | ≥ 8.158 |
| Region fraction, shared | ≥ 0.20 and at least 2 regions | same |

Cutoffs are those stored in the `.npz` files and `leaf_gate_config.json`. They are not the 0.85 Healthy rule. The 0.85 rule runs only after a photograph has been accepted.

### 10.3 Three different performance questions

These must stay separate in the paper.

| Question | What was measured | Current matching evidence |
|---|---|---|
| 1. Healthy/Damaged classifier, leaf check skipped | Labels among photographs the evaluator chose to score | Section 9. Test: 114/130 at the 0.85 rule. |
| 2. Leaf validation, accept or reject | Whether non-leaves are refused and calamansi photographs are accepted | Gate artifacts of 19 October 2026, which match the gate files still deployed. Joint class correctness inside those files is **not** the November classifier and is omitted. |
| 3. Full pipeline on the November classifier | Leaf check and 0.85 rule together | Stored for the **30** new validation photographs only. Full-pipeline accuracy on the 130 test photographs with the November classifier: **NOT VERIFIED.** |

### 10.4 Leaf-validation rates that match the deployed gates

`backend/outputs/gate_evaluation.json` was generated at 2026-10-19T04:36:05Z. Its method string is the same two-stage, both-gates, whole-photograph-then-regions procedure the API uses. The species cutoffs in that era match the cutoffs still stored in `leaf_gate.npz`. These rates describe the **current gates**. They do not describe the November condition classifier.

Acceptance of the 130 calamansi test photographs: **1.000** (Damaged 1.000, Healthy 1.000, n = 130).

| Negative collection | Rejected | n | Accepted only through regions |
|---|---:|---:|---:|
| Other citrus leaves | 0.9885 | 87 | 0 |
| Other citrus leaves, PlantVillage | 1.0000 | 73 | 0 |
| Lemon leaves | 0.9758 | 124 | 1 |
| Orange leaves (HLB set) | 0.9697 | 66 | 0 |
| iNaturalist other citrus | 0.7644 | 505 | 39 |
| Other plant leaves | 0.9870 | 463 | 0 |
| Flowers | 0.9794 | 97 | 1 |
| Citrus fruits | 1.0000 | 19 | 0 |
| Everyday objects | 0.9858 | 141 | 0 |
| Caltech objects | 0.9770 | 174 | 0 |
| People | 0.9915 | 118 | 0 |
| Empty backgrounds | 0.9889 | 270 | 0 |

`species_evaluation_final.json` (2026-10-19T04:29:36Z) adds a blur measurement on the same species cutoffs: **40** blurred calamansi photographs, **accepted 0.000**; **40** blurred lemon photographs, **accepted 0.000**; **40** blurred orange photographs, **accepted 0.000**. The “correct” fields in that file mix acceptance with an older classifier and are not used as November classification scores.

The same species file records weaker rejection on held-out iNaturalist citrus (for example key lime accepted 0.2524 of 103, lemon 0.2233 of 103, makrut lime 0.3654 of 104, Persian lime 0.2472 of 89, orange 0.0943 of 106). Those fractions are acceptance, so rejection is one minus the fraction. This agrees with the 0.7644 rejection on the larger iNaturalist other-citrus pool: studio citrus is usually rejected, while some real photographs of related citrus are not.

Small real-world groups in that file (n = 1 or n = 2) are too small to support a rate in the paper and are not quoted as performance.

### 10.5 Full pipeline on the 30 new validation photographs

`field_retrain_eval.json` object `field_val_pipeline`, n = 30:

| Outcome | Count |
|---|---:|
| Correct class after acceptance | 17 |
| Wrong class after acceptance | 1 |
| Rejected by the leaf check | 12 |

Reject reasons: “does not look like a calamansi leaf” 11; “too different from every calamansi leaf the model was trained on” 1.

The file also stores unlabeled triples `Healthy: [15, 9, 8]` and `Damaged: [15, 9, 9]`. The file does not name the three positions. They are consistent with 15 photographs of each class, 9 accepted in each class, and 8 + 9 = 17 correct, which matches the named totals (accepted 18 = 30 − 12; correct 17; wrong 1). That reading is an internal consistency check, not a field name in the file.

This is the only stored end-to-end result for the November classifier together with the deployed gates. Twelve of these thirty outdoor validation photographs never reached the condition classifier.

---

## 11. System Architecture

```mermaid
flowchart LR
  browser[React interface] --> api[FastAPI on Uvicorn]
  api --> auth[Supabase Auth]
  api --> gate[Sharpness and combined leaf gate]
  gate --> cnn[MobileNetV2 condition classifier]
  cnn --> rule[85 percent Healthy rule]
  rule --> db[detection_logs]
  api --> bucket[Private leaf-images bucket]
  api --> audit[security_audit_logs]
  db --> reports[History, statistics, CSV]
```

| Layer | Role |
|---|---|
| React frontend | Pages, camera, charts, theme. Calls the API with cookies. Does not run the neural network. |
| FastAPI | Sessions, upload checks, inference lock, persistence, reports. |
| Leaf validation | TensorFlow gate models plus NumPy logistic regression, PCA, and nearest neighbor. |
| Condition model | TensorFlow/Keras MobileNetV2 loaded once in the application lifespan (`backend/main.py`). |
| Supabase | PostgreSQL tables, Auth, and private object storage when `SUPABASE_URL` and the service-role key are set. |
| SQLite fallback | `backend/data/local_detections.db` and a local upload folder when the database mode is local or when Supabase is unset (`create_repository`). Account features then return “Accounts are not available”. |
| Reporting | SQL or SQLite reads already stored predictions. Reports do not re-run the model. |

The browser never receives the service-role key. Image URLs for the Supabase bucket are signed for 3,600 seconds (`SIGNED_URL_SECONDS` in `storage.py`).

---

## 12. Complete Image Detection Workflow

1. **Authentication.** `POST /api/predict` depends on `current_user`. The account must be signed in, email-verified, and not suspended.
2. **Selection.** The user drops a file, picks a file, or captures a camera frame as JPEG quality 0.92. The client resizes and re-encodes oversized images (`imageFile.ts`) before upload. The server still enforces its own checks.
3. **File validation.** Content type and Pillow format must be an allowed image. Size limit is 5 MB (`MAX_UPLOAD_MB`). Empty and corrupt files are rejected.
4. **Preprocessing.** EXIF, RGB, square pad, 224×224 bilinear resize.
5. **Blur check.** Laplacian variance below 8.158 rejects the photograph.
6. **Calamansi verification.** Both gates on the whole photograph, then region voting if needed (Section 10).
7. **Classification.** Sigmoid P(Healthy) on the accepted image or on the weighted accepted regions.
8. **85% rule.** `decide` assigns Healthy or Damaged.
9. **Result fields.** Class, confidence of that class, `prob_healthy`, `prob_damaged`, model version `mobilenetv2-20261121-1141`, `low_confidence`, `healthy_min_confidence`, and `analysis` (`whole_photo` or `leaf_regions`).
10. **Presentation.** Result card and, from history, the detail page (Section 8.4).
11. **Storage.** The image is stored, then one `detection_logs` row is inserted for the signed-in user. If storage fails, the row can still be saved and the response includes a warning. If the database insert fails after a successful classification, the API returns HTTP 502 and includes the class in the error text.
12. **Later use.** Dashboard totals, the log, the detail page, reports, and CSV all read these rows. They do not reclassify the photograph.

**Invalid image.** Format and size failures return 415, 413, or 422. Blur and leaf-gate failures return 422 with `code: not_calamansi_leaf` and save no detection. The user can submit another photograph. The condition model is not asked to choose Healthy or Damaged for that file.

---

## 13. Database Architecture

The production design is Supabase PostgreSQL plus Supabase Auth. The SQLite file repeats the detection table only.

### 13.1 `public.detection_logs`

Defined in `supabase/schema.sql`, extended by migration 002.

| Column | Role |
|---|---|
| `id` | UUID primary key |
| `predicted_class` | `Healthy` or `Damaged` |
| `confidence` | Probability of the predicted class, 0 to 1 |
| `prob_healthy`, `prob_damaged` | Both model probabilities |
| `image_path` | Object path in the private bucket, or null |
| `original_filename` | At most 255 characters |
| `model_version` | Required. New rows from this system use `mobilenetv2-20261121-1141`. |
| `created_at` | Timestamp |
| `user_id` | Foreign key to `auth.users`, `ON DELETE SET NULL` |

Indexes: `created_at`, `(predicted_class, created_at)`, `(user_id, created_at)`.

### 13.2 `public.profiles`

| Column | Role |
|---|---|
| `id` | Primary key and foreign key to `auth.users`, cascade delete |
| `full_name` | 1–100 characters |
| `username` | 3–30 characters, lowercase letters, digits, underscore; unique case-insensitively |
| `role` | `user` or `admin`, default `user` |
| `account_status` | `active` or `suspended` |
| `email_verified_at` | Copied from Auth when the email is confirmed |
| `created_at`, `updated_at` | Timestamps |

A trigger creates the profile when Auth creates the user, always with role `user`. Another trigger blocks a non-server update of role, status, or verification.

### 13.3 `public.security_audit_logs`

| Column | Role |
|---|---|
| `id` | Identity primary key |
| `user_id` | Nullable foreign key to `auth.users` |
| `event_type` | Short lowercase event name |
| `event_status` | `success`, `failure`, or `blocked` |
| `email_hash`, `ip_hash` | Keyed hashes, not the raw email or IP |
| `metadata` | JSON. The writer is required not to put passwords, codes, or tokens here. |
| `created_at` | Timestamp |

### 13.4 Authentication data

Email, password hash, and one-time codes are held by Supabase Auth (`auth.users`), not by a second password table. Migration 002 states this explicitly. This document does not copy any credential.

### 13.5 Image storage

Bucket `leaf-images`, private, 5 MB, MIME types JPEG, PNG, and WEBP. The backend uploads with the service role and returns one-hour signed URLs. Local mode stores files under `backend/data/uploads` and serves them through an authenticated API path.

### 13.6 Access restrictions

| Table | Restriction |
|---|---|
| `detection_logs` | Row Level Security enabled. `anon` has no grant. `authenticated` may select own rows, or all rows if `is_admin()`. Inserts used by the app are service-role writes from FastAPI, not browser writes of a class label. |
| `profiles` | RLS enabled. Authenticated users may read their own row, or all rows if they are an active admin. They may update only their own name and username. |
| `security_audit_logs` | RLS enabled. No policies for `anon` or `authenticated`. Service role only. |

SQLite has no RLS. It is the unconfigured fallback, and `storage.py` describes it as not the production store.

---

## 14. Security Features

Verified from `backend/auth.py`, `backend/main.py`, `backend/admin.py`, and the SQL migrations. Defaults are the code defaults; a deployment can override them with environment variables.

| Control | Implementation |
|---|---|
| Registration validation | Email pattern, username pattern, duplicate email and username checks, strong password. |
| Password rules | 8–72 characters, lowercase, uppercase, digit, symbol, and the password may not contain the email local-part or the username when those are at least 4 characters. |
| Email verification | Supabase one-time code. Unverified accounts cannot use protected endpoints. |
| Code limits | At most 5 sends per hour, 60 seconds between sends, 5 wrong attempts before a new code is required. |
| Forgot / reset password | Same code limits. Unknown emails are not confirmed. Reset revokes sessions. |
| Login | Generic error text. 5 failures for the email locks sign-in for 15 minutes. 30 failures from one IP in 15 minutes also lock. |
| Session cookies | `cl_at` access token, HttpOnly, SameSite Lax, path `/`. `cl_rt` refresh token, HttpOnly, SameSite Strict, path `/api/auth`, default 7 days. `cl_csrf` is readable by the page and must be echoed as `X-CSRF-Token` on state-changing requests. |
| Cookie secure flag | Off unless `AUTH_COOKIE_SECURE` is true. Appropriate for local HTTP; HTTPS deployment should set it. |
| CSRF | Middleware in `auth.py` checks the token on unsafe methods. |
| Role-based access | `admin_user` requires role `admin`. The React `RequireAdmin` guard matches it. |
| Suspension | `account_status = suspended` plus an Auth ban. The next authenticated request fails. Administrators cannot suspend themselves. |
| Database restrictions | Section 13.6. |
| Storage | Private bucket, no anon storage policy in the schema, signed URLs. |
| Audit log | Registration, login, verification, password events, and admin changes. Hashes instead of raw email and IP. |
| Upload security | Type, format, size, and image-decode checks. The class label is computed on the server. The client cannot post a class. |
| Identifier hiding | A detection the user does not own is a 404. |
| Secrets | Service-role key stays in server environment. This document does not record it. Error text passed to clients is stripped of that key (`_safe_error`). |

Email delivery itself is Supabase Auth. A successful inbox test on 21 November 2026 is **NOT VERIFIED** in the repository.

---

## 15. Software Testing and Validation

### 15.1 Automated tests that exist

No pytest result file, JUnit file, or log dated 21 November 2026 was found. **None of these tests is reported as passed on the documentation date.** They are evidence of what the project is able to check, not of a fresh run.

`backend/tests/test_auth.py` defines: CSRF required; registration validation; unverified accounts blocked; verification-code rules and session lifecycle; too many wrong codes; generic login errors and lockout; forgot-password behavior and session revocation; suspended account and admin-only endpoints.

`backend/tests/test_admin.py` defines: admin endpoints require an administrator; overview counts come from the database; search, edit, suspend, and delete; activity log hides hashes; activity filters; users see only their own activity; password change signs out other sessions; default admin provisioning.

`backend/tests/test_api.py` defines: health; calamansi leaves classified and saved; non-calamansi images rejected and not saved; synthetic non-leaves rejected; the 85% Healthy rule; older Healthy rows below 0.85 become Damaged; a lemon-leaf regression; a blurred calamansi photograph is not classified; upload validation; detection queries; missing session rejected; users see only their detections while administrators see all in the admin console; frontend routes and caching.

Several API tests are parameterized, so the number of cases is larger than the number of function definitions. The exact collected count of a pytest run is **NOT VERIFIED**.

There is no frontend test script in `frontend/package.json`. Frontend behavior was inspected from source. A browser execution log for 21 November 2026 is not part of this documentation pass.

### 15.2 Evaluation artifacts used as validation evidence

| Artifact | Date in the file | Used in this document as |
|---|---|---|
| `field_retrain_eval.json` `test_0.85` | File has no timestamp | Deployed-rule test metrics, Section 9 |
| `field_retrain_eval.json` `field_val_classifier_0.85` | No timestamp | Classifier-only score on 30 new validation photographs |
| `field_retrain_eval.json` `field_val_pipeline` | No timestamp | End-to-end score on those 30 |
| `gate_evaluation.json` | 2026-10-19 | Leaf-gate acceptance and rejection for the gates still deployed |
| `species_evaluation_final.json` | 2026-10-19 | Blur rejection and additional citrus acceptance rates |
| `evaluation_metrics.json` | 2026-11-21 | Identifies the November model, but its decision point is not the application rule, so its accuracy table is not used |
| `training_history.json` | Written with the 21 November model | Epoch counts and the fine-tuning boundary |

Responsive layout, light mode, and dark mode are implemented (Section 2.D). A recorded pass/fail session for those presentations on this date is **NOT VERIFIED**.

---

## 16. System Limitations

These limits follow from the current data and the current numbers. They are properties of this system, not defects introduced for the paper.

1. **Binary labels only.** The model cannot name a pest, a fungus, or a nutrient problem. Damaged means “not reported Healthy under the 0.85 rule,” which includes both visibly damaged leaves and healthy leaves whose Healthy probability missed the cutoff. On the test set, 15 of 60 healthy leaves fell into that second group.

2. **The 85% rule is not an accuracy guarantee.** Test accuracy under that rule is 0.8769, not 0.85. Healthy precision is high (0.9783) and Healthy recall is lower (0.7500).

3. **Dataset composition.** Of 1,288 readable files in the dataset report, 1,088 are 416×416, which is the studio export size. The report’s background counts are dominated by the blue category (463 Damaged, 401 Healthy). The 200 cellphone photographs are included in training and validation only. They do not enlarge the 130-image test set.

4. **Near-duplicate studio photographs.** The dataset report lists near-duplicate pairs, including pairs whose paths fall in different splits. Exact file-hash duplicates are zero. The test manifest was kept as a fixed set of 130 files, but visual similarity between some studio bursts remains a limit on how independent those photographs are.

5. **Related citrus.** Deployed gates reject about 97% or more of the studio lemon, orange, and other packaged citrus-leaf sets, but only 0.7644 of 505 iNaturalist other-citrus images. Calamansi leaves and other citrus leaves remain confusable in real photographs.

6. **Outdoor photographs and the current leaf check.** The gates predate the 200 new photographs. On the 30 new validation photographs, the full pipeline rejected 12 and classified 18, with 17 correct and 1 wrong. The classifier-only score on the same 30 was 29/30. The gap is the leaf check, not the condition head. End-to-end accuracy on the 130 studio test images with the November classifier was **not** re-measured in a stored file. The October gate file does say those 130 were all accepted by the gates; that acceptance can be cited, and a joint accuracy from October must not be attached to the November classifier.

7. **Blur and framing.** Photographs below the sharpness cutoff are refused. Region analysis can classify parts of a larger photograph, but the interface warns that a dark, blurry, or poorly framed leaf should be photographed again. The system does not repair a bad photograph.

8. **Low-confidence Damaged results.** When P(Healthy) is below 0.85 but not low enough to make P(Damaged) reach 0.70, the class is still Damaged and the interface marks the result as low-confidence. The class is not withheld.

9. **Operating conditions.** Training-device CPU/GPU identity is not recorded. The settings panel can show a different accuracy from Section 9 because it reads a different decision point (Section 8.6). Authors who copy that panel into the paper will not be reporting the deployed rule.

10. **Security scope.** Controls in Section 14 are application controls. Hosting, HTTPS, and the Supabase project’s live policy state were not re-audited from the cloud console for this document.

---

## 17. Future Recommendations

The following are recommendations, not features of the 21 November 2026 system.

1. **Keep collecting outdoor calamansi photographs** with varied light and backgrounds, and place a locked portion of them in a future test split. The current test split does not contain the 200 new photographs, so it cannot by itself measure that new condition.

2. **Rebuild and re-evaluate the leaf gates on the outdoor photographs** before claiming field rejection rates. Twelve of thirty new validation photographs are still refused by the gates now deployed.

3. **Report the 85% rule whenever accuracy is reported.** Any table produced by `evaluate_model.py` from the metadata decision point should stay out of the results section, or the paper will describe a rule the application does not use.

4. **Treat other citrus as a standing error source.** The iNaturalist rejection rate of 0.7644 is the clearest evidence that a new negative collection, or a revised gate, still needs a held-out citrus test before it replaces the current files.

5. **If the research question moves past Healthy versus Damaged,** that requires new labels and a different model. The current sigmoid cannot be described as a disease identifier.

6. **Publish the confusion matrix in Section 9.2** rather than a single accuracy. The 15 healthy-to-damaged test errors are the result a reader needs in order to understand the cutoff.

7. **Add a stored end-to-end evaluation** of the November classifier plus the current gates on the 130 test photographs, so the paper does not have to leave that cell blank.

8. **Interface work,** if continued, should stay on contrast, focus, and the existing explanation text. No additional product function is required for the result tables in this document.

---

## 18. IEEE Research Paper Reference Summary

This section maps verified material to a five-part conference paper. It does not invent a literature review. Citations that are not stated in the project files are left for the authors to supply.

### I. Introduction

Use:

- The problem statement in Section 1.4: a two-class leaf decision, plus the need to refuse non-leaves.
- The scope sentence: web-based image classification, not object detection and not disease identification.
- The user-visible rule in one sentence: Healthy only when P(Healthy) ≥ 0.85.
- The contribution list: a deployed MobileNetV2 classifier (`mobilenetv2-20261121-1141`), a dual leaf gate, a web system with accounts and audit logs, and the test metrics in Section 9.2.

Do not put a second accuracy from the settings screen in the introduction.

### II. Related literature and studies

The repository does not contain a literature database. Do not add papers that were not read. Technical anchors that **are** named by the project, and that the related-work section can connect once the authors have the original publications, are:

- MobileNetV2 loaded as `tf.keras.applications.MobileNetV2` with ImageNet weights (`train_model.py`, `train_gate.py`). The authors should cite the MobileNetV2 paper and the ImageNet description from the publications they consult, not from this file.
- The Citrus Leaves dataset of Rauf et al., 2019, Mendeley Data `3f83gxmv57`, named in `dataset_report.json` as the source of 150 excluded non-calamansi copies and as a negative source for leaf validation.
- The studio images are identified only as a Roboflow export (`config.py`). The original photographers, year, and Roboflow URL are **NOT VERIFIED** here and should be confirmed before they are printed as a citation.

A related-work discussion can contrast image classification with object detection using Section 4.10, and can contrast supervised condition classification with the unsupervised PCA step using Section 4.15. Those contrasts are about this system. They are not substitutes for cited papers.

### III. Methodology

Include:

- Section 6 table of 367/414, 75/85, and 60/70, and the statement that 200 new photographs were added only to training and validation.
- Preprocessing, excluded augment copies, excluded citrus copies, and the fixed 130-image test split (Section 6.5).
- Training recipe and the hyperparameter table in Section 7.
- The four-part model: supervised MobileNetV2 condition head; supervised gate CNN; supervised logistic regression; unsupervised PCA used only for novelty distance (Section 4).
- The inference order in Section 10.1 and the cutoff table in Section 10.2.
- The decision rule in Section 8, with the explicit statement that 0.85 is not an accuracy.
- The architecture diagram in Section 11.
- Software stack table in Section 3, reduced to the items the paper’s methodology actually depends on.

Suggested methodology figure: the flowchart in Section 4.14.

Suggested methodology table: the dataset split table in Section 6.2.

### IV. Results and discussion

Include only:

- Section 9.2 table and confusion matrix as the test result of the deployed rule.
- ROC AUC 0.9905, with the definition in Section 9.4.
- The interpretation in Section 9.5: high Healthy precision, lower Healthy recall, one damaged leaf called Healthy.
- Section 9.3 only if it is labeled “30 new validation photographs, classifier only, not the test set.”
- Section 10.4 rejection table for the leaf gates, dated as the 19 October 2026 evaluation of the gates that are still deployed.
- Section 10.5 as the current end-to-end evidence, limited to 30 photographs.
- Section 16 as the discussion of threats to validity, especially citrus confusion, studio backgrounds, and the missing end-to-end test-set score.

Do not import accuracy figures from `evaluation_metrics.json` into this section.

Suggested results table: Section 9.2.

Suggested results figure: the 2×2 confusion matrix in Section 9.2.

### V. Conclusion and recommendations

A supportable conclusion is:

The working system classifies an accepted calamansi leaf photograph as Healthy only when the deployed MobileNetV2 assigns that class a probability of at least 0.85, and otherwise as Damaged. On the 130-image test manifest, that rule matched the stored label on 114 photographs (accuracy 0.8769, macro F1 0.8726, ROC AUC 0.9905). The same system refuses non-leaf photographs with the gates documented in Section 10. It does not identify a disease, and its leaf check still rejects 12 of the 30 newly added outdoor validation photographs.

Recommendations should follow Section 17 and should be written in the future tense.

---

## Verification Status

Confirmed from source, metadata, `splits.csv`, or a named artifact on 21 November 2026:

- Application title, routes, and the feature lists in Section 2.
- Two reported classes and the absence of an object-detection head.
- `HEALTHY_MIN_CONFIDENCE = 0.85` and `Predictor.decide`.
- Deployed classifier file, version, time, parameter count, 30 completed epochs, validation loss 0.1226, validation AUC 0.9913, and 49.6 minutes.
- Manifest counts, including 200 new photographs and zero of them in the test split.
- Gate file shapes and cutoffs.
- Test metrics under the 0.85 rule in Section 9.2.
- Gate rejection table from the 19 October 2026 artifact that matches the deployed gate files.
- Database tables, RLS intent, cookies, and password rules as written in the repository.

**NOT VERIFIED**, and therefore not filled with an estimated number:

| Item | Why it is open |
|---|---|
| Training-set accuracy under the 85% rule | No stored evaluation applies `HEALTHY_MIN_CONFIDENCE` to the training photographs. |
| Full 160-image validation accuracy under the 85% rule | The stored 0.85 validation figure covers only the 30 new validation photographs. |
| End-to-end accuracy of the November classifier plus the current gates on the 130 test photographs | Not present as a named field in the evaluation artifacts. |
| CPU model and whether a GPU was used for the 49.6-minute run | Not stored in `model_metadata.json`. |
| Which training stage, frozen head or fine-tuned backbone, supplied the saved weights | The script can keep either. The metadata does not say which. |
| Batch size and fine-tune depth actually passed on the command line | They match the script defaults, and the epoch count matches those defaults, but they are not logged in the metadata. |
| Gate CNN epoch count and parameter count | Not stored in `leaf_gate.json`. |
| PostgreSQL server version and a live RLS audit of the hosted project | Only the SQL files were inspected. |
| pytest collected-count and pass/fail on 21 November 2026 | Test functions exist; a result log does not. |
| Frontend automated tests | No test script in `package.json`. |
| Formal WCAG audit, and a recorded responsive / theme test session | Implementation was inspected; an audit report was not. |
| Roboflow dataset URL and the original studio-photo citation details | Not in `config.py` beyond the words “Roboflow export”. |
| Meaning of `by_label` triples beyond the consistency check in Section 10.5 | The JSON does not name the three positions, and the writer script is not in the repository. |
| Inbox delivery of verification email | Not observable from source. |

`evaluation_metrics.json` is deliberately unused for accuracy, precision, recall, and F1 in this document because `evaluate_model.py` does not apply the application’s 0.85 rule. The settings page that displays that file has the same limitation.

No model, dataset file, database, or application source was modified to produce this reference.

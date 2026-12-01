"""Make the existing train/evaluate scripts use the live Healthy rule in metadata/evaluation.

One-time, safe textual patch. It checks the exact expected source lines first and
backs up both Python files before editing. It never trains or alters images/models.

Run from backend/: python patch_threshold_85.py
"""
from __future__ import annotations

from datetime import datetime
from pathlib import Path
import shutil

BACKEND = Path(__file__).resolve().parent


def patch():
    changes = {
        "train_model.py": [
            ('    SEED,\n    SPLITS_CSV,', '    HEALTHY_MIN_CONFIDENCE,\n    SEED,\n    SPLITS_CSV,'),
            ('        "threshold": 0.5,', '        "threshold": float(HEALTHY_MIN_CONFIDENCE),'),
        ],
        "evaluate_model.py": [
            ('from config import CLASS_NAMES, EVALUATION_JSON, OUTPUTS_DIR, SEED',
             'from config import CLASS_NAMES, EVALUATION_JSON, OUTPUTS_DIR, SEED, HEALTHY_MIN_CONFIDENCE'),
            ('    t = predictor.threshold', '    t = float(HEALTHY_MIN_CONFIDENCE)'),
        ],
    }
    updates = {}
    for filename, replacements in changes.items():
        path = BACKEND / filename
        src = path.read_text(encoding="utf-8")
        updated = src
        for old, new in replacements:
            if old in updated:
                updated = updated.replace(old, new, 1)
            elif new in updated:
                continue  # already patched
            else:
                raise RuntimeError(f"Unexpected source content in {filename}: {old!r}. No files changed.")
        updates[path] = updated
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    for path, src in updates.items():
        if path.read_text(encoding="utf-8") != src:
            backup = path.with_name(path.name + f".backup_{stamp}")
            shutil.copy2(path, backup)
            path.write_text(src, encoding="utf-8")
            print(f"Updated {path.name}; original saved to {backup.name}")
        else:
            print(f"Already compatible: {path.name}")
    print("Done. Scripts now use HEALTHY_MIN_CONFIDENCE from config.py.")
    print("This did NOT train or evaluate the classifier.")


if __name__ == "__main__":
    patch()

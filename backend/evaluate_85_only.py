"""Evaluate the active Healthy/Damaged classifier at the LIVE 85% rule.

Reads the existing model and existing manifest; never trains or modifies them.
Outputs into backend/outputs/, without overwriting old standard evaluations:
  balanced_evaluation_85.json
  balanced_confusion_matrix_85.png

Run from backend/: python evaluate_85_only.py
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone

import numpy as np
from config import CLASS_NAMES, HEALTHY_MIN_CONFIDENCE, OUTPUTS_DIR, SPLITS_CSV
from evaluate_model import predict_probs, summarize
from predict import Predictor
from train_model import load_split


def main():
    threshold = float(HEALTHY_MIN_CONFIDENCE)
    if abs(threshold - 0.85) > 1e-9:
        raise SystemExit(f"Expected live threshold 0.85, got {threshold}; refusing inconsistent evaluation.")
    predictor = Predictor(require_gate=False)  # classifier ONLY, no species/general gate
    report = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "model_version": predictor.version,
        "architecture": predictor.metadata.get("architecture"),
        "model_file": predictor.metadata.get("model_file"),
        "threshold": threshold,
        "evaluation_scope": "Healthy/Damaged classifier only (leaf validation not applied)",
        "manifest_sha256": hashlib.sha256(SPLITS_CSV.read_bytes()).hexdigest(),
    }
    for split in ("train", "val", "test"):
        x, y, _ = load_split(split)
        p_healthy = predict_probs(predictor, x)
        report[split] = summarize(y, p_healthy, threshold)
    counts = report["test"]["confusion_matrix"]
    report["test_correct"] = int(counts[0][0] + counts[1][1])
    report["test_incorrect"] = report["test"]["n"] - report["test_correct"]
    output = OUTPUTS_DIR / "balanced_evaluation_85.json"
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")

    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    cm = np.asarray(counts)
    fig, ax = plt.subplots(figsize=(4.8, 4.3))
    ax.imshow(cm)
    ax.set_xticks([0, 1], CLASS_NAMES)
    ax.set_yticks([0, 1], CLASS_NAMES)
    ax.set_xlabel("Predicted class")
    ax.set_ylabel("Actual class")
    ax.set_title("Held-out test confusion matrix (85% Healthy threshold)")
    for i in range(2):
        for j in range(2):
            ax.text(j, i, str(cm[i, j]), ha="center", va="center")
    fig.tight_layout()
    fig.savefig(OUTPUTS_DIR / "balanced_confusion_matrix_85.png", dpi=140)
    plt.close(fig)

    print(f"Model: {predictor.version}")
    print(f"Live Healthy threshold: {threshold:.2f}")
    print(f"Test: {report['test_correct']} correct / {report['test']['n']} "
          f"({report['test']['accuracy'] * 100:.2f}% accuracy)")
    print(f"Macro F1: {report['test']['macro_f1']:.4f}; ROC AUC: {report['test'].get('roc_auc')}")
    print("Confusion matrix [actual Damaged,Healthy x predicted Damaged,Healthy]:", counts)
    print("Saved:", output)
    print("NOTE: This is classifier-only accuracy; gate + classifier needs a separate test.")


if __name__ == "__main__":
    main()

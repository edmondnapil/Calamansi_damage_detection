r"""Audit shared 'field' group labels in the balanced splits.csv.

Usage from backend/: 
    .\.venv\Scripts\python.exe audit_fix_field_groups.py
    .\.venv\Scripts\python.exe audit_fix_field_groups.py --fix-groups

Neither invocation moves or deletes images, changes a train/val/test assignment,
or retrains a model. --fix-groups only changes the group metadata field.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import shutil
from datetime import datetime
from pathlib import Path

import numpy as np
from PIL import Image

from config import DATASET_DIR, SPLITS_CSV
from prepare_dataset import similarity_features


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fix-groups", action="store_true", help="Fix generic field group IDs after passing the cross-split audit")
    args = parser.parse_args()

    manifest = Path(SPLITS_CSV)
    with manifest.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        fieldnames = reader.fieldnames
        rows = list(reader)
    if not fieldnames or "group" not in fieldnames:
        raise SystemExit("The manifest has no 'group' column. No changes made.")

    field_rows = [r for r in rows if r.get("group", "").strip().lower() == "field"]
    splits = {}
    for r in field_rows:
        splits[r["split"]] = splits.get(r["split"], 0) + 1
    print(f"Rows with generic group='field': {len(field_rows)}; splits={splits}")
    if not field_rows:
        print("No generic 'field' group IDs to audit or fix.")
        return

    features = []
    for r in field_rows:
        file_path = Path(DATASET_DIR) / r["filepath"]
        if not file_path.is_file():
            raise SystemExit(f"Missing image: {file_path}\nNo changes made.")
        content_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
        with Image.open(file_path) as im:
            whole, leaf_crop = similarity_features(im)
        features.append((content_hash, whole, leaf_crop))

    issues = []
    for i, a in enumerate(field_rows):
        for j in range(i + 1, len(field_rows)):
            b = field_rows[j]
            if a["split"] == b["split"]:
                continue
            ha, whole_a, crop_a = features[i]
            hb, whole_b, crop_b = features[j]
            exact = ha == hb
            whole_similarity = float(np.dot(whole_a, whole_b))
            leaf_similarity = float(np.dot(crop_a, crop_b))
            # The whole-image cutoff is from prepare_dataset.py. A very high
            # crop similarity is a conservative *review flag*, not proof.
            if exact or whole_similarity >= 0.995 or leaf_similarity >= 0.985:
                issues.append({
                    "split_a": a["split"], "class_a": a["label"], "image_a": a["filepath"],
                    "split_b": b["split"], "class_b": b["label"], "image_b": b["filepath"],
                    "exact_match": str(exact), "whole_similarity": f"{whole_similarity:.5f}",
                    "leaf_crop_similarity": f"{leaf_similarity:.5f}",
                })

    report = manifest.parent / "field_cross_split_review.csv"
    headers = ["split_a", "class_a", "image_a", "split_b", "class_b", "image_b", "exact_match", "whole_similarity", "leaf_crop_similarity"]
    with report.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=headers)
        writer.writeheader()
        writer.writerows(issues)

    print(f"Cross-split potentially duplicated image pairs: {len(issues)}")
    print(f"Report: {report}")
    if issues:
        print("WARNING: Potential same-leaf or duplicate photographs across train/val.")
        print("Please visually inspect the reported pairs before retraining.")
        for item in issues[:5]:
            print(f"  {item['image_a']} <> {item['image_b']} | exact={item['exact_match']}, whole={item['whole_similarity']}, crop={item['leaf_crop_similarity']}")
        if len(issues) > 5:
            print(f"  ...and {len(issues)-5} more pairs in CSV")
        if args.fix_groups:
            raise SystemExit("NOT FIXED: review cross-split image pairs first. Original manifest unchanged.")
        return

    print("No exact or highly similar cross-split pairs were detected in the 'field' group by these checks.")
    print("This is not proof that different photos cannot show the same physical leaf.")
    if not args.fix_groups:
        print("Audit only. To replace the generic 'field' group IDs with per-file IDs, run --fix-groups.")
        return

    backup = manifest.with_name(f"splits_before_field_group_fix_{datetime.now():%Y%m%d_%H%M%S}.csv")
    shutil.copy2(manifest, backup)
    # Preserve the exact train/val/test selection and file ordering. Equal file
    # hashes within one split get an identical ID; different photos get unique IDs.
    mapping = {r["filepath"]: f"field_{features[i][0][:20]}" for i, r in enumerate(field_rows)}
    for r in rows:
        if r.get("group", "").strip().lower() == "field":
            r["group"] = mapping[r["filepath"]]

    temp = manifest.with_suffix(".tmp")
    with temp.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    temp.replace(manifest)
    print(f"Updated group IDs for {len(field_rows)} images without changing any labels or splits.")
    print(f"Backup: {backup}")
    print(f"Manifest: {manifest}")


if __name__ == "__main__":
    main()

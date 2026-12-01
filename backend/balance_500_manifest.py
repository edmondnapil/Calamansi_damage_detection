"""Balance an existing calamansi splits.csv to exactly 500 original images/class.

Conservative policy:
- Preserve EVERY held-out test image and its assignment.
- Preserve all Healthy validation images; downsample Damaged validation to match.
- Remove any remaining class excess from training.
- Prefer keeping recent cellphone photographs when file names identify them.
- Keep whole manifest duplicate groups together within each split/class.
- Never move/delete image files, retrain, or modify a model.

Run from backend/:
  python balance_500_manifest.py             # preview (no manifest replacement)
  python balance_500_manifest.py --apply     # backup then activate balanced manifest

Expects current 1,071-image manifest: train H367/D414, val H75/D85,
test H60/D70. Will stop with an error if the layout has changed.
"""
from __future__ import annotations

import argparse
import csv
import json
import random
import shutil
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

TARGET = 500
SEED = 42
EXPECTED = {
    ("train", "Healthy"): 367, ("train", "Damaged"): 414,
    ("val", "Healthy"): 75, ("val", "Damaged"): 85,
    ("test", "Healthy"): 60, ("test", "Damaged"): 70,
}


def is_recent_phone_image(filename: str) -> bool:
    """A *preference*, not a guarantee: match known Nov. 21 filename families."""
    base = Path(filename).name.lower()
    return any(key in base for key in ("messenger_creation", ".trashed-", "images ("))


def read_manifest(path: Path):
    with path.open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        fields = reader.fieldnames or []
        if not {"filepath", "label", "split"}.issubset(fields):
            raise ValueError("splits.csv must contain filepath, label, split columns")
        rows = list(reader)
    if not rows:
        raise ValueError("Empty manifest")
    if len({r["filepath"] for r in rows}) != len(rows):
        raise ValueError("Duplicate paths already exist in the manifest. Please audit first.")
    for r in rows:
        if r["label"].lower() not in ("healthy", "damaged"):
            raise ValueError(f"Unknown class label: {r['label']}")
        r["label"] = r["label"].capitalize()
        if r["split"] == "valid":
            r["split"] = "val"
        if r["split"] not in ("train", "val", "test"):
            raise ValueError(f"Unknown split: {r['split']}")
    return rows, fields


def choose_removals(rows: list[dict], count: int, seed: int) -> set[str]:
    """Exact subset sum over duplicate groups, preferring older image families."""
    if count == 0:
        return set()
    groups: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        # A missing group means a singleton; do not accidentally collapse all blanks.
        group = (r.get("group") or "").strip() or f"file:{r['filepath']}"
        groups[group].append(r)
    rng = random.Random(seed)
    items = list(groups.items())
    rng.shuffle(items)
    # Groups without newly added cellphone photos are considered first for removal.
    items.sort(key=lambda it: sum(is_recent_phone_image(m["filepath"]) for m in it[1]))
    options: dict[int, tuple[str, ...]] = {0: ()}
    for gid, members in items:
        size = len(members)
        for total, selected in list(options.items()):
            new_total = total + size
            if new_total <= count and new_total not in options:
                options[new_total] = selected + (gid,)
        if count in options:
            break
    if count not in options:
        raise RuntimeError(
            f"Cannot exclude exactly {count} images without splitting a duplicate group. "
            "No existing file was changed. Review group IDs and targets manually."
        )
    chosen = set(options[count])
    removed = {r["filepath"] for gid, members in groups.items() if gid in chosen for r in members}
    if len(removed) != count:
        raise AssertionError("Removal count mismatch")
    return removed


def count_table(rows):
    c = Counter((r["split"], r["label"]) for r in rows)
    return {f"{split}/{label}": c[(split, label)]
            for split in ("train", "val", "test") for label in ("Healthy", "Damaged")}


def balance(source: Path, preview: Path, report_path: Path, exclusions_path: Path, apply: bool):
    rows, fields = read_manifest(source)
    counts = Counter((r["split"], r["label"]) for r in rows)
    if counts != Counter(EXPECTED):
        raise ValueError(
            f"Current manifest counts differ from the verified Nov. 21 inventory.\n"
            f"Found: {count_table(rows)}\nExpected: "
            f"{ {f'{s}/{l}': n for (s, l), n in EXPECTED.items()} }\n"
            "No changes made. Do not blindly overwrite a newer manifest."
        )

    # Keep both existing test groups unchanged, including their class imbalance.
    # Healthy: exclude 2 from training, retain all validation and test.
    # Damaged: remove 10 from validation and 59 from training.
    plan = {("train", "Healthy"): 2, ("train", "Damaged"): 59,
            ("val", "Damaged"): 10}
    removed = set()
    for i, ((split, label), n) in enumerate(plan.items()):
        subset = [r for r in rows if (r["split"], r["label"]) == (split, label)]
        removed.update(choose_removals(subset, n, SEED + i))
    kept = [r for r in rows if r["filepath"] not in removed]
    dropped = [r for r in rows if r["filepath"] in removed]

    total = Counter(r["label"] for r in kept)
    if total != Counter({"Healthy": TARGET, "Damaged": TARGET}):
        raise AssertionError("Final class balance incorrect")
    for label in ("Healthy", "Damaged"):
        before_test = {r["filepath"] for r in rows if r["split"] == "test" and r["label"] == label}
        after_test = {r["filepath"] for r in kept if r["split"] == "test" and r["label"] == label}
        if before_test != after_test:
            raise AssertionError("Test split was changed!")

    # Report inherited grouping conflicts; removing rows never creates new conflicts.
    group_splits = defaultdict(set)
    for r in kept:
        if r.get("group"):
            group_splits[r["group"]].add(r["split"])
    inherited_cross_split = sum(len(x) > 1 for x in group_splits.values())
    report = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "target_per_class": TARGET,
        "original_counts": count_table(rows),
        "balanced_counts": count_table(kept),
        "totals": dict(total),
        "removed_counts": dict(Counter(f"{r['split']}/{r['label']}" for r in dropped)),
        "source_manifest": str(source),
        "preview_manifest": str(preview),
        "test_untouched": True,
        "source_images_deleted_or_moved": False,
        "cross_split_group_ids_remaining": inherited_cross_split,
        "warning": ("Cross-split group IDs in the supplied manifest require manual review; "
                    "this script does not repair existing train/test leakage." if inherited_cross_split else ""),
    }
    preview.parent.mkdir(parents=True, exist_ok=True)
    with preview.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader(); writer.writerows(kept)
    with exclusions_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields + ["reason"])
        writer.writeheader()
        for r in dropped:
            writer.writerow({**r, "reason": "not selected for exactly 500 source images/class"})
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("\nCurrent:", count_table(rows))
    print("Balanced:", count_table(kept))
    print("Class totals:", dict(total))
    print("Removed from manifest:", len(dropped), "| Original image files untouched")
    print("Test split: 130 photographs, completely unchanged")
    print("Preview:", preview)
    print("Exclusion list:", exclusions_path)
    if inherited_cross_split:
        print(f"WARNING: {inherited_cross_split} cross-split group IDs remain; investigate before claiming no leakage.")
    if apply:
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup = source.with_name(f"splits_before_balance_{stamp}.csv")
        shutil.copy2(source, backup)
        shutil.copy2(preview, source)
        print("Activated balanced manifest:", source)
        print("Backup:", backup)
    else:
        print("Preview only. Run with --apply after reviewing it to activate.")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="back up and replace outputs/splits.csv")
    parser.add_argument("--source", type=Path, help="override source manifest path (for inspection)")
    args = parser.parse_args()
    backend = Path(__file__).resolve().parent
    source = args.source or (backend / "outputs" / "splits.csv")
    preview = source.with_name("splits_balanced_500.csv")
    report_path = source.with_name("balance_500_report.json")
    exclusions_path = source.with_name("excluded_for_balance.csv")
    balance(source, preview, report_path, exclusions_path, args.apply)


if __name__ == "__main__":
    main()

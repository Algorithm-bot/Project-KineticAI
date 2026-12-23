#!/usr/bin/env python3
"""Prepare the locally downloaded exercise videos for classifier training.

The Dataset directory is expected to contain folders named ``squat``,
``push-up``, ``shoulder press``, ``barbell biceps curl``, and/or
``hammer curl`` at any depth. Videos are converted to MediaPipe pose
sequences in ``training_data``. Hammer curls and barbell biceps curls are
combined as the app's single ``bicepCurl`` exercise.

Run this before ``python train_classifier.py``. It does not download or
delete dataset files.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from collections import Counter
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
from tqdm import tqdm

SEQUENCE_LENGTH = 30
NUM_LANDMARKS = 33
FEATURES_PER_LANDMARK = 4
VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov"}

# Folder name in the downloaded dataset -> classifier label used by the app.
DATASET_LABELS = {
    "squat": "squat",
    "push-up": "pushup",
    "shoulder press": "overheadPress",
    "barbell biceps curl": "bicepCurl",
    "hammer curl": "bicepCurl",
}
EXERCISE_LABELS = ("squat", "pushup", "overheadPress", "bicepCurl")
POSE_MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
    "pose_landmarker_full/float16/latest/pose_landmarker_full.task"
)


def label_for_video(video_path: Path) -> str | None:
    """Get a label from the nearest recognised parent directory."""
    for parent in video_path.parents:
        label = DATASET_LABELS.get(parent.name.casefold())
        if label:
            return label
    return None


def find_videos(dataset_dir: Path) -> list[tuple[Path, str]]:
    videos = []
    for path in dataset_dir.rglob("*"):
        if path.is_file() and path.suffix.casefold() in VIDEO_EXTENSIONS:
            label = label_for_video(path)
            if label:
                videos.append((path, label))
    return sorted(videos, key=lambda item: str(item[0]).casefold())


def ensure_pose_model(model_path: Path) -> Path:
    if model_path.exists():
        return model_path
    model_path.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading the MediaPipe pose model to {model_path}...")
    try:
        urllib.request.urlretrieve(POSE_MODEL_URL, model_path)
    except Exception as error:
        raise RuntimeError(
            "Could not download the MediaPipe pose model. Check your connection "
            f"or put pose_landmarker_full.task at {model_path}."
        ) from error
    return model_path


def extract_sequence(
    video_path: Path, landmarker: vision.PoseLandmarker, start_timestamp_ms: int
) -> tuple[list[list[list[float]]] | None, int]:
    """Uniformly sample one fixed-size landmark sequence from a video."""
    capture = cv2.VideoCapture(str(video_path))
    frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
    if frame_count <= 0:
        capture.release()
        return None, start_timestamp_ms

    sample_indices = np.linspace(0, frame_count - 1, SEQUENCE_LENGTH, dtype=int)
    wanted = set(sample_indices.tolist())
    frames: dict[int, np.ndarray] = {}
    index = 0
    while index < frame_count:
        ok, frame = capture.read()
        if not ok:
            break
        if index in wanted:
            frames[index] = frame
        index += 1
    capture.release()

    sequence = []
    zero_pose = [[0.0] * FEATURES_PER_LANDMARK for _ in range(NUM_LANDMARKS)]
    for position, frame_index in enumerate(sample_indices):
        frame = frames.get(int(frame_index))
        if frame is None:
            sequence.append(zero_pose)
            continue
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        result = landmarker.detect_for_video(image, start_timestamp_ms + position * 33)
        if result.pose_landmarks:
            pose = result.pose_landmarks[0]
            sequence.append([[lm.x, lm.y, lm.z, lm.visibility] for lm in pose])
        else:
            sequence.append(zero_pose)
    # VIDEO mode requires a strictly increasing timestamp even between videos.
    return sequence, start_timestamp_ms + SEQUENCE_LENGTH * 33


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-dir", type=Path, default=Path("Dataset"))
    parser.add_argument("--output-dir", type=Path, default=Path("training_data"))
    parser.add_argument(
        "--pose-model", type=Path, default=Path("models/pose_landmarker_full.task")
    )
    args = parser.parse_args()

    if not args.dataset_dir.is_dir():
        sys.exit(f"Dataset directory not found: {args.dataset_dir}")

    videos = find_videos(args.dataset_dir)
    if not videos:
        sys.exit("No labelled .mp4, .avi, or .mov videos were found.")
    print(f"Found {len(videos)} labelled videos: {dict(Counter(label for _, label in videos))}")

    model_path = ensure_pose_model(args.pose_model)
    options = vision.PoseLandmarkerOptions(
        base_options=python.BaseOptions(model_asset_path=str(model_path)),
        running_mode=vision.RunningMode.VIDEO,
        num_poses=1,
        min_pose_detection_confidence=0.5,
        min_pose_presence_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    sequences = {label: [] for label in EXERCISE_LABELS}
    failures = []
    timestamp_ms = 0
    with vision.PoseLandmarker.create_from_options(options) as landmarker:
        for video_path, label in tqdm(videos, desc="Extracting pose landmarks"):
            try:
                sequence, timestamp_ms = extract_sequence(video_path, landmarker, timestamp_ms)
                if sequence is None:
                    failures.append((video_path, "video could not be read"))
                else:
                    sequences[label].append(sequence)
            except Exception as error:
                failures.append((video_path, str(error)))

    missing = [label for label, values in sequences.items() if not values]
    if missing:
        sys.exit(f"No usable sequences for: {', '.join(missing)}")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    for label, values in sequences.items():
        output_file = args.output_dir / f"{label}.json"
        output_file.write_text(json.dumps(values), encoding="utf-8")
        print(f"Wrote {len(values)} sequences to {output_file}")
    (args.output_dir / "label_mapping.json").write_text(
        json.dumps({index: label for index, label in enumerate(EXERCISE_LABELS)}, indent=2),
        encoding="utf-8",
    )
    if failures:
        print(f"Skipped {len(failures)} unreadable/problem videos.")
        for path, reason in failures[:10]:
            print(f"  {path}: {reason}")
    print("Preparation complete. Run: python train_classifier.py")


if __name__ == "__main__":
    main()

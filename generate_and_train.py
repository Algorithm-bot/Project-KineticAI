#!/usr/bin/env python3
"""
Generate synthetic training data and train the exercise classifier.

This is a quick-start script that:
1. Generates synthetic landmark sequences for the currently supported exercises
2. Trains the LSTM classifier
3. Exports to ONNX for browser inference

Run this first to get a baseline model, then improve with real data.
"""

import os
import json
import numpy as np

# Add parent directory to path
import sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from train_classifier import (
    ExerciseLSTM, ExerciseDataset, generate_synthetic_data,
    EXERCISE_LABELS, SEQUENCE_LENGTH, NUM_LANDMARKS, FEATURES_PER_LANDMARK,
    INPUT_SIZE, NUM_CLASSES, HIDDEN_SIZE, NUM_LAYERS, DROPOUT,
    BATCH_SIZE, EPOCHS, LEARNING_RATE, DEVICE, MODEL_SAVE_PATH
)

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix
import onnx

def generate_training_data(output_dir="training_data", samples_per_class=500):
    """Generate synthetic training data for all exercises."""
    print(f"Generating {samples_per_class} samples per class for {len(EXERCISE_LABELS)} exercises...")

    sequences, labels = generate_synthetic_data(samples_per_class)

    os.makedirs(output_dir, exist_ok=True)

    # Save per-exercise JSON files (format expected by train_classifier.py)
    label_to_idx = {label: i for i, label in enumerate(EXERCISE_LABELS)}

    for label in EXERCISE_LABELS:
        label_sequences = sequences[labels == label_to_idx[label]]
        # Convert to [seq_len, 132] format
        flat_sequences = label_sequences.reshape(-1, SEQUENCE_LENGTH, INPUT_SIZE).tolist()

        output_file = os.path.join(output_dir, f"{label}.json")
        with open(output_file, 'w') as f:
            json.dump(flat_sequences, f)
        print(f"  Saved {len(flat_sequences)} sequences for {label} to {output_file}")

    # Save label mapping
    with open(os.path.join(output_dir, "label_mapping.json"), 'w') as f:
        json.dump({i: label for i, label in enumerate(EXERCISE_LABELS)}, f, indent=2)

    return sequences, labels

def train_and_export(sequences, labels, model_path=MODEL_SAVE_PATH):
    """Train model and export to ONNX."""
    print(f"\nTraining on {len(sequences)} samples...")
    print(f"Device: {DEVICE}")

    # Split data
    X_train, X_val, y_train, y_val = train_test_split(
        sequences, labels, test_size=0.2, random_state=42, stratify=labels
    )

    print(f"Train: {len(X_train)}, Val: {len(X_val)}")

    # Create data loaders
    train_dataset = ExerciseDataset(X_train, y_train)
    val_dataset = ExerciseDataset(X_val, y_val)

    train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False)

    # Create model
    model = ExerciseLSTM(
        input_size=INPUT_SIZE,
        hidden_size=HIDDEN_SIZE,
        num_layers=NUM_LAYERS,
        num_classes=NUM_CLASSES,
        dropout=DROPOUT,
    )

    print(f"Model parameters: {sum(p.numel() for p in model.parameters()):,}")

    # Train
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.AdamW(model.parameters(), lr=LEARNING_RATE, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)

    model.to(DEVICE)
    best_val_acc = 0.0

    for epoch in range(EPOCHS):
        # Training
        model.train()
        train_loss = 0.0
        train_correct = 0
        train_total = 0

        for seqs, lbls in train_loader:
            seqs, lbls = seqs.to(DEVICE), lbls.to(DEVICE)

            optimizer.zero_grad()
            outputs = model(seqs)
            loss = criterion(outputs, lbls)
            loss.backward()
            optimizer.step()

            train_loss += loss.item()
            _, predicted = outputs.max(1)
            train_total += lbls.size(0)
            train_correct += predicted.eq(lbls).sum().item()

        train_acc = 100. * train_correct / train_total

        # Validation
        model.eval()
        val_correct = 0
        val_total = 0
        all_preds = []
        all_labels = []

        with torch.no_grad():
            for seqs, lbls in val_loader:
                seqs, lbls = seqs.to(DEVICE), lbls.to(DEVICE)
                outputs = model(seqs)
                _, predicted = outputs.max(1)
                val_total += lbls.size(0)
                val_correct += predicted.eq(lbls).sum().item()
                all_preds.extend(predicted.cpu().numpy())
                all_labels.extend(lbls.cpu().numpy())

        val_acc = 100. * val_correct / val_total

        print(f"Epoch {epoch+1}/{EPOCHS}: "
              f"Train Loss: {train_loss/len(train_loader):.4f}, "
              f"Train Acc: {train_acc:.2f}%, "
              f"Val Acc: {val_acc:.2f}%")

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            torch.save(model.state_dict(), 'best_model.pth')
            print(f"  -> New best model saved (Val Acc: {val_acc:.2f}%)")

        scheduler.step()

    # Load best model
    model.load_state_dict(torch.load('best_model.pth'))

    # Final evaluation
    model.eval()
    all_preds = []
    all_labels = []
    with torch.no_grad():
        for seqs, lbls in val_loader:
            seqs = seqs.to(DEVICE)
            outputs = model(seqs)
            _, predicted = outputs.max(1)
            all_preds.extend(predicted.cpu().numpy())
            all_labels.extend(lbls.numpy())

    print("\nClassification Report:")
    print(classification_report(all_labels, all_preds, target_names=EXERCISE_LABELS))

    print("\nConfusion Matrix:")
    cm = confusion_matrix(all_labels, all_preds)
    print(cm)

    # Export to ONNX
    os.makedirs(os.path.dirname(model_path), exist_ok=True)

    model.eval()
    model.cpu()
    dummy_input = torch.randn(1, SEQUENCE_LENGTH, INPUT_SIZE)

    torch.onnx.export(
        model,
        dummy_input,
        model_path,
        export_params=True,
        opset_version=14,
        do_constant_folding=True,
        input_names=['input'],
        output_names=['probs'],
        dynamic_axes={
            'input': {0: 'batch_size'},
            'probs': {0: 'batch_size'},
        },
    )

    # Verify ONNX model
    onnx_model = onnx.load(model_path)
    onnx.checker.check_model(onnx_model)
    print(f"\nONNX model saved to {model_path}")

    # Test with ONNX Runtime
    import onnxruntime as ort
    ort_session = ort.InferenceSession(model_path)
    ort_inputs = {'input': dummy_input.numpy()}
    ort_outputs = ort_session.run(None, ort_inputs)
    print(f"ONNX Runtime test output shape: {ort_outputs[0].shape}")

    # Copy to public/models for web use
    import shutil
    public_model_dir = "public/models"
    os.makedirs(public_model_dir, exist_ok=True)
    shutil.copy(model_path, os.path.join(public_model_dir, "exercise_classifier.onnx"))
    shutil.copy("training_data/label_mapping.json", os.path.join(public_model_dir, "label_mapping.json"))
    print(f"Copied to {public_model_dir}/ for web inference")

    return model

def main():
    print("=" * 60)
    print("Synthetic-data baseline + Train Classifier")
    print("=" * 60)

    # Generate synthetic data
    sequences, labels = generate_training_data("training_data", samples_per_class=500)

    # Train and export
    train_and_export(sequences, labels)

    print("\n" + "=" * 60)
    print("Training complete!")
    print(f"Model saved to: {MODEL_SAVE_PATH}")
    print(f"Also copied to: public/models/exercise_classifier.onnx")
    print("\nNext steps:")
    print("1. The model is now ready for browser inference via onnxruntime-web")
    print("2. For the downloaded Dataset, use download_and_process_data.py first")
    print("3. Then run: python train_classifier.py")
    print("=" * 60)

if __name__ == "__main__":
    main()

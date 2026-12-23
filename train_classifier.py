#!/usr/bin/env python3
"""
Exercise Classifier Training Script

Trains an LSTM model to classify the locally available exercises from
MediaPipe pose sequences.
Outputs ONNX model for browser inference with onnxruntime-web.

Requirements:
- PyTorch
- onnx
- onnxruntime
- numpy
- scikit-learn
"""

import os
import json
import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix
import onnx
import onnxruntime as ort

# =============================================================================
# CONFIGURATION
# =============================================================================

EXERCISE_LABELS = [
    'squat',
    'pushup',
    'overheadPress',
    'bicepCurl',
]

SEQUENCE_LENGTH = 30
NUM_LANDMARKS = 33
FEATURES_PER_LANDMARK = 4  # x, y, z, visibility
INPUT_SIZE = NUM_LANDMARKS * FEATURES_PER_LANDMARK  # 132
NUM_CLASSES = len(EXERCISE_LABELS)
HIDDEN_SIZE = 128
NUM_LAYERS = 2
DROPOUT = 0.3
BATCH_SIZE = 32
EPOCHS = 50
LEARNING_RATE = 1e-3
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'

MODEL_SAVE_PATH = 'models/exercise_classifier.onnx'
DATA_DIR = 'training_data'  # Directory with per-exercise JSON files

# =============================================================================
# MODEL DEFINITION
# =============================================================================

class ExerciseLSTM(nn.Module):
    """Bidirectional LSTM for exercise classification from pose sequences."""

    def __init__(self, input_size: int, hidden_size: int, num_layers: int,
                 num_classes: int, dropout: float):
        super().__init__()
        self.hidden_size = hidden_size
        self.num_layers = num_layers

        self.lstm = nn.LSTM(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            bidirectional=True,
            dropout=dropout if num_layers > 1 else 0,
        )

        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(hidden_size * 2, num_classes)  # *2 for bidirectional

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: [batch, seq_len, input_size]
        lstm_out, _ = self.lstm(x)  # [batch, seq_len, hidden_size * 2]

        # Use last time step
        last_out = lstm_out[:, -1, :]  # [batch, hidden_size * 2]
        out = self.dropout(last_out)
        out = self.fc(out)  # [batch, num_classes]
        return out

# =============================================================================
# DATA LOADING
# =============================================================================

class ExerciseDataset(Dataset):
    """Dataset for exercise pose sequences."""

    def __init__(self, sequences: np.ndarray, labels: np.ndarray):
        self.sequences = torch.FloatTensor(sequences)
        self.labels = torch.LongTensor(labels)

    def __len__(self):
        return len(self.sequences)

    def __getitem__(self, idx):
        return self.sequences[idx], self.labels[idx]

def load_training_data(data_dir: str) -> tuple:
    """
    Load training data from JSON files.
    Expected format: data_dir/{exercise_name}.json
    Each file contains list of sequences, each sequence is [30, 33, 4]
    """
    sequences = []
    labels = []

    label_to_idx = {label: i for i, label in enumerate(EXERCISE_LABELS)}

    for label in EXERCISE_LABELS:
        file_path = os.path.join(data_dir, f'{label}.json')
        if not os.path.exists(file_path):
            print(f'Warning: {file_path} not found, skipping...')
            continue

        with open(file_path, 'r') as f:
            data = json.load(f)

        # data should be list of sequences: [[30, 33, 4], ...]
        for seq in data:
            seq_array = np.array(seq, dtype=np.float32)
            if seq_array.shape == (SEQUENCE_LENGTH, NUM_LANDMARKS, FEATURES_PER_LANDMARK):
                # Flatten to [30, 132]
                seq_flat = seq_array.reshape(SEQUENCE_LENGTH, INPUT_SIZE)
                sequences.append(seq_flat)
                labels.append(label_to_idx[label])
            else:
                print(f'Warning: Skipping sequence with shape {seq_array.shape}')

    return np.array(sequences), np.array(labels)

def generate_synthetic_data(num_samples_per_class: int = 100) -> tuple:
    """Generate synthetic training data for testing without real data."""
    print('Generating synthetic training data...')
    sequences = []
    labels = []

    for label_idx, label in enumerate(EXERCISE_LABELS):
        for _ in range(num_samples_per_class):
            # Generate synthetic pose sequence with some noise
            seq = np.random.randn(SEQUENCE_LENGTH, NUM_LANDMARKS, FEATURES_PER_LANDMARK).astype(np.float32)
            # Add exercise-specific patterns (simplified)
            if 'squat' in label:
                seq[:, 25:27, 1] -= 0.3  # Knees lower
            elif 'pushup' in label:
                seq[:, 13:15, 0] += 0.2  # Elbows bend
            elif 'bicepCurl' in label:
                seq[:, 13:15, 1] -= 0.4  # Elbows flex

            seq_flat = seq.reshape(SEQUENCE_LENGTH, INPUT_SIZE)
            sequences.append(seq_flat)
            labels.append(label_idx)

    return np.array(sequences), np.array(labels)

# =============================================================================
# TRAINING
# =============================================================================

def train_model(model: nn.Module, train_loader: DataLoader, val_loader: DataLoader,
                epochs: int, lr: float, device: str) -> nn.Module:
    """Train the model."""
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)

    model.to(device)
    best_val_acc = -1.0

    for epoch in range(epochs):
        # Training
        model.train()
        train_loss = 0.0
        train_correct = 0
        train_total = 0

        for sequences, labels in train_loader:
            sequences, labels = sequences.to(device), labels.to(device)

            optimizer.zero_grad()
            outputs = model(sequences)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            train_loss += loss.item()
            _, predicted = outputs.max(1)
            train_total += labels.size(0)
            train_correct += predicted.eq(labels).sum().item()

        train_acc = 100. * train_correct / train_total

        # Validation
        model.eval()
        val_correct = 0
        val_total = 0
        all_preds = []
        all_labels = []

        with torch.no_grad():
            for sequences, labels in val_loader:
                sequences, labels = sequences.to(device), labels.to(device)
                outputs = model(sequences)
                _, predicted = outputs.max(1)
                val_total += labels.size(0)
                val_correct += predicted.eq(labels).sum().item()
                all_preds.extend(predicted.cpu().numpy())
                all_labels.extend(labels.cpu().numpy())

        val_acc = 100. * val_correct / val_total

        print(f'Epoch {epoch+1}/{epochs}: '
              f'Train Loss: {train_loss/len(train_loader):.4f}, '
              f'Train Acc: {train_acc:.2f}%, '
              f'Val Acc: {val_acc:.2f}%')

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            torch.save(model.state_dict(), 'best_model.pth')
            print(f'  -> New best model saved (Val Acc: {val_acc:.2f}%)')

        scheduler.step()

    # Load best model
    model.load_state_dict(torch.load('best_model.pth'))
    return model

# =============================================================================
# ONNX EXPORT
# =============================================================================

def export_onnx(model: nn.Module, output_path: str):
    """Export PyTorch model to ONNX format."""
    model.eval()
    model.cpu()

    dummy_input = torch.randn(1, SEQUENCE_LENGTH, INPUT_SIZE)

    torch.onnx.export(
        model,
        dummy_input,
        output_path,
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
    onnx_model = onnx.load(output_path)
    onnx.checker.check_model(onnx_model)
    print(f'ONNX model saved to {output_path}')

    # Test with ONNX Runtime
    ort_session = ort.InferenceSession(output_path)
    ort_inputs = {'input': dummy_input.numpy()}
    ort_outputs = ort_session.run(None, ort_inputs)
    print(f'ONNX Runtime test output shape: {ort_outputs[0].shape}')

# =============================================================================
# MAIN
# =============================================================================

def main():
    print(f'Using device: {DEVICE}')
    print(f'Exercise labels: {EXERCISE_LABELS}')

    if not os.path.exists(DATA_DIR):
        raise FileNotFoundError(
            f'{DATA_DIR} was not found. Run python download_and_process_data.py first.'
        )
    sequences, labels = load_training_data(DATA_DIR)
    if len(sequences) == 0:
        raise ValueError(
            f'No valid pose sequences found in {DATA_DIR}. '
            'Run python download_and_process_data.py first.'
        )
    present_labels = set(labels.tolist())
    missing_labels = [label for index, label in enumerate(EXERCISE_LABELS) if index not in present_labels]
    if missing_labels:
        raise ValueError(f'Missing training data for: {", ".join(missing_labels)}')
    print(f'Loaded {len(sequences)} sequences from {DATA_DIR}')

    # Split data
    X_train, X_val, y_train, y_val = train_test_split(
        sequences, labels, test_size=0.2, random_state=42, stratify=labels
    )

    print(f'Train: {len(X_train)}, Val: {len(X_val)}')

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

    print(f'Model parameters: {sum(p.numel() for p in model.parameters()):,}')

    # Train
    model = train_model(model, train_loader, val_loader, EPOCHS, LEARNING_RATE, DEVICE)

    # Final evaluation
    model.eval()
    all_preds = []
    all_labels = []
    with torch.no_grad():
        for sequences, labels in val_loader:
            sequences = sequences.to(DEVICE)
            outputs = model(sequences)
            _, predicted = outputs.max(1)
            all_preds.extend(predicted.cpu().numpy())
            all_labels.extend(labels.numpy())

    print('\nClassification Report:')
    print(classification_report(all_labels, all_preds, target_names=EXERCISE_LABELS))

    print('\nConfusion Matrix:')
    cm = confusion_matrix(all_labels, all_preds)
    print(cm)

    # Export to ONNX
    os.makedirs(os.path.dirname(MODEL_SAVE_PATH), exist_ok=True)
    export_onnx(model, MODEL_SAVE_PATH)

    # Save label mapping
    with open('models/label_mapping.json', 'w') as f:
        json.dump({i: label for i, label in enumerate(EXERCISE_LABELS)}, f)

    os.makedirs('public/models', exist_ok=True)
    import shutil
    shutil.copy(MODEL_SAVE_PATH, 'public/models/exercise_classifier.onnx')
    shutil.copy('models/label_mapping.json', 'public/models/label_mapping.json')

    print('\nTraining complete!')

if __name__ == '__main__':
    main()

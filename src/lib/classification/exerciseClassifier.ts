import React from 'react';
import * as ort from 'onnxruntime-web';
import type { Landmark } from '@/types/pose';

// Exercise labels matching EXERCISE_REGISTRY
export const EXERCISE_LABELS = [
  'squat',
  'pushup',
  'overheadPress',
  'bicepCurl',
] as const;

export type ExerciseLabel = typeof EXERCISE_LABELS[number];

export interface ClassificationResult {
  exercise: ExerciseLabel;
  confidence: number;
  allScores: Record<ExerciseLabel, number>;
}

const SEQUENCE_LENGTH = 30; // frames
const NUM_LANDMARKS = 33;
const FEATURES_PER_LANDMARK = 4; // x, y, z, visibility
// const INPUT_SIZE = SEQUENCE_LENGTH * NUM_LANDMARKS * FEATURES_PER_LANDMARK; // 3960 (unused)

/** Exercise classifier using ONNX Runtime Web */
export class ExerciseClassifier {
  private session: ort.InferenceSession | null = null;
  private sequence: number[][] = [];
  private readonly sequenceLength: number;
  private isInitialized = false;
  private modelUrl: string;

  constructor(modelUrl: string = '/models/exercise_classifier.onnx') {
    this.modelUrl = modelUrl;
    this.sequenceLength = SEQUENCE_LENGTH;
  }

  /** Initialize the ONNX session */
  async init(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // Configure ONNX Runtime Web
      ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
      ort.env.wasm.numThreads = 1;

      this.session = await ort.InferenceSession.create(this.modelUrl, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });

      this.isInitialized = true;
      console.log('[ExerciseClassifier] Model loaded successfully');
    } catch (error) {
      console.error('[ExerciseClassifier] Failed to load model:', error);
      throw error;
    }
  }

  /** Check if classifier is ready */
  ready(): boolean {
    return this.isInitialized && this.session !== null;
  }

  /** Add landmarks to sequence buffer */
  addFrame(landmarks: Landmark[]): void {
    // Flatten landmarks to feature vector: [x, y, z, visibility] * 33
    const features = landmarks.flatMap(lm => [lm.x, lm.y, lm.z, lm.visibility]);

    // Pad if fewer landmarks (shouldn't happen with MediaPipe)
    while (features.length < NUM_LANDMARKS * FEATURES_PER_LANDMARK) {
      features.push(0, 0, 0, 0);
    }

    this.sequence.push(features);

    // Keep only the last SEQUENCE_LENGTH frames
    if (this.sequence.length > this.sequenceLength) {
      this.sequence.shift();
    }
  }

  /** Check if we have enough frames for classification */
  canClassify(): boolean {
    return this.sequence.length >= this.sequenceLength;
  }

  /** Classify current sequence */
  async classify(): Promise<ClassificationResult | null> {
    if (!this.ready() || !this.canClassify()) return null;
    if (!this.session) return null;

    try {
      // Prepare input tensor: [1, SEQUENCE_LENGTH, 132]
      const inputData = new Float32Array(this.sequence.flat());
      const inputTensor = new ort.Tensor('float32', inputData, [1, this.sequenceLength, NUM_LANDMARKS * FEATURES_PER_LANDMARK]);

      // Run inference
      const outputs = await this.session.run({ input: inputTensor });

      // Get output probabilities
      const probs = outputs.probs?.data || outputs.output?.data;
      if (!probs) {
        console.warn('[ExerciseClassifier] No output tensor found');
        return null;
      }

      // The PyTorch model exports logits. Convert them to probabilities here
      // so confidence and score values are meaningful in the UI.
      const logits = Array.from(probs as Float32Array);
      const maxLogit = Math.max(...logits);
      const expScores = logits.map(score => Math.exp(score - maxLogit));
      const total = expScores.reduce((sum, score) => sum + score, 0);
      const scores = expScores.map(score => score / total);
      const maxIdx = scores.indexOf(Math.max(...scores));
      const exercise = EXERCISE_LABELS[maxIdx] || 'unknown';
      const confidence = scores[maxIdx];

      // Build all scores object
      const allScores: Record<ExerciseLabel, number> = {} as Record<ExerciseLabel, number>;
      EXERCISE_LABELS.forEach((label, i) => {
        allScores[label] = scores[i] || 0;
      });

      return { exercise, confidence, allScores };
    } catch (error) {
      console.error('[ExerciseClassifier] Classification error:', error);
      return null;
    }
  }

  /** Reset sequence buffer (call when exercise changes) */
  reset(): void {
    this.sequence = [];
  }

  /** Get current sequence length */
  getSequenceLength(): number {
    return this.sequence.length;
  }
}

/** Hook for using exercise classifier in React */
export function useExerciseClassifier(modelUrl?: string) {
  const classifierRef = React.useRef<ExerciseClassifier | null>(null);
  const [currentExercise, setCurrentExercise] = React.useState<ExerciseLabel | 'unknown'>('unknown');
  const [confidence, setConfidence] = React.useState(0);
  const [isReady, setIsReady] = React.useState(false);
  const [canClassify, setCanClassify] = React.useState(false);

  React.useEffect(() => {
    const classifier = new ExerciseClassifier(modelUrl);
    classifierRef.current = classifier;

    classifier.init().then(() => {
      setIsReady(true);
    }).catch(() => {
      setIsReady(false);
    });

    return () => {
      // Cleanup if needed
    };
  }, [modelUrl]);

  const addFrame = React.useCallback((landmarks: Landmark[]) => {
    classifierRef.current?.addFrame(landmarks);
    // Update canClassify state after adding frame
    setCanClassify(classifierRef.current?.canClassify() ?? false);
  }, []);

  const classify = React.useCallback(async () => {
    const result = await classifierRef.current?.classify();
    if (result) {
      setCurrentExercise(result.exercise);
      setConfidence(result.confidence);
      return result;
    }
    return null;
  }, []);

  const reset = React.useCallback(() => {
    classifierRef.current?.reset();
    setCurrentExercise('unknown');
    setConfidence(0);
    setCanClassify(false);
  }, []);

  return {
    addFrame,
    classify,
    reset,
    currentExercise,
    confidence,
    isReady,
    canClassify,
  };
}

import type { Landmark } from '@/types/pose';

/** Alpha (smoothing factor) per joint type. Lower = more smoothing, higher = more responsive */
export const JOINT_ALPHA_CONFIG = {
  default: 0.3,
  left_hip: 0.2,
  right_hip: 0.2,
  left_knee: 0.25,
  right_knee: 0.25,
  left_ankle: 0.3,
  right_ankle: 0.3,
  left_shoulder: 0.3,
  right_shoulder: 0.3,
  left_elbow: 0.4,
  right_elbow: 0.4,
  left_wrist: 0.5,
  right_wrist: 0.5,
} as const;

/** Maps landmark index to joint type name for alpha lookup */
const LANDMARK_INDEX_TO_JOINT: Record<number, keyof typeof JOINT_ALPHA_CONFIG> = {
  11: 'left_shoulder',
  12: 'right_shoulder',
  13: 'left_elbow',
  14: 'right_elbow',
  15: 'left_wrist',
  16: 'right_wrist',
  23: 'left_hip',
  24: 'right_hip',
  25: 'left_knee',
  26: 'right_knee',
  27: 'left_ankle',
  28: 'right_ankle',
};

/** State for a single landmark: last smoothed value and whether it's initialized */
interface LandmarkState {
  x: number;
  y: number;
  z: number;
  visibility: number;
  initialized: boolean;
}

/**
 * TemporalSmoother applies Exponential Moving Average (EMA) smoothing to pose landmarks.
 * Maintains per-landmark history with configurable alpha per joint type.
 */
export class TemporalSmoother {
  private state: LandmarkState[] = [];
  private alphaConfig: typeof JOINT_ALPHA_CONFIG;

  constructor(alphaConfig: typeof JOINT_ALPHA_CONFIG = JOINT_ALPHA_CONFIG) {
    this.alphaConfig = alphaConfig;
    // Initialize state for all 33 landmarks
    this.reset();
  }

  /**
   * Get alpha value for a specific landmark index
   */
  private getAlpha(index: number): number {
    const jointName = LANDMARK_INDEX_TO_JOINT[index];
    if (jointName) {
      return this.alphaConfig[jointName];
    }
    return this.alphaConfig.default;
  }

  /**
   * Apply EMA smoothing to landmarks
   * @param landmarks - Array of 33 landmarks from MediaPipe
   * @returns Smoothed landmarks array
   */
  smooth(landmarks: Landmark[]): Landmark[] {
    if (!landmarks || landmarks.length === 0) {
      return landmarks;
    }

    const smoothed: Landmark[] = [];

    for (let i = 0; i < landmarks.length; i++) {
      const current = landmarks[i];
      const state = this.state[i];
      const alpha = this.getAlpha(i);

      if (!state.initialized) {
        // First frame: use raw values, mark as initialized
        state.x = current.x;
        state.y = current.y;
        state.z = current.z;
        state.visibility = current.visibility;
        state.initialized = true;

        smoothed.push({
          x: current.x,
          y: current.y,
          z: current.z,
          visibility: current.visibility,
        });
      } else {
        // Apply EMA: new = alpha * current + (1 - alpha) * previous
        const newX = alpha * current.x + (1 - alpha) * state.x;
        const newY = alpha * current.y + (1 - alpha) * state.y;
        const newZ = alpha * current.z + (1 - alpha) * state.z;
        // Preserve visibility score from current frame (don't smooth visibility)
        const newVisibility = current.visibility;

        state.x = newX;
        state.y = newY;
        state.z = newZ;
        state.visibility = newVisibility;

        smoothed.push({
          x: newX,
          y: newY,
          z: newZ,
          visibility: newVisibility,
        });
      }
    }

    return smoothed;
  }

  /**
   * Reset all landmark states (e.g., when exercise changes)
   */
  reset(): void {
    this.state = Array.from({ length: 33 }, () => ({
      x: 0,
      y: 0,
      z: 0,
      visibility: 0,
      initialized: false,
    }));
  }

  /**
   * Check if smoother has been initialized (has seen at least one frame)
   */
  isInitialized(): boolean {
    return this.state.some((s) => s.initialized);
  }
}

/**
 * Create a new TemporalSmoother instance with default configuration
 */
export function createTemporalSmoother(): TemporalSmoother {
  return new TemporalSmoother();
}
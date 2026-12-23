import { describe, it, expect } from 'vitest';
import { computeJointAngles } from '@/lib/analysis/jointAngleEngine';
import { JOINT_PAIRS } from '@/data/constants';
import { LandmarkIndex } from '@/types/pose';
import { calculateAngle3D } from '@/lib/utils/math';
import { generateLandmarks } from './syntheticLandmarks';

describe('Debug Synthetic Angles', () => {
  it('shows bicep curl angles', () => {
    for (const p of [0, 0.25, 0.5, 0.75, 1.0]) {
      const landmarks = generateLandmarks('bicep-curl', p, { side: 'left', noise: 0 });
      const angles = computeJointAngles(landmarks, JOINT_PAIRS);
      const leftElbow = angles.find(a => a.name === 'Left Elbow');
      console.log(`Bicep Curl Progress ${p}: Left Elbow = ${leftElbow?.angle.toFixed(1) || 'NOT FOUND'}°`);
    }
  });

  it('shows squat angles', () => {
    for (const p of [0, 0.25, 0.5, 0.75, 1.0]) {
      const landmarks = generateLandmarks('squat', p, { noise: 0 });
      const angles = computeJointAngles(landmarks, JOINT_PAIRS);
      const leftKnee = angles.find(a => a.name === 'Left Knee');
      console.log(`Squat Progress ${p}: Left Knee = ${leftKnee?.angle.toFixed(1) || 'NOT FOUND'}°`);
    }
  });

  it('shows overhead press angles', () => {
    for (const p of [0, 0.25, 0.5, 0.75, 1.0]) {
      const landmarks = generateLandmarks('overhead-press', p, { side: 'left', noise: 0 });
      const angles = computeJointAngles(landmarks, JOINT_PAIRS);
      const leftElbow = angles.find(a => a.name === 'Left Elbow');
      console.log(`Overhead Press Progress ${p}: Left Elbow = ${leftElbow?.angle.toFixed(1) || 'NOT FOUND'}°`);
    }
  });

  it('shows all joint angles for bicep curl at progress 0.5', () => {
    const landmarks = generateLandmarks('bicep-curl', 0.5, { side: 'left', noise: 0 });
    const angles = computeJointAngles(landmarks, JOINT_PAIRS);
    console.log('\nAll angles at bicep curl progress 0.5:');
    angles.forEach(a => console.log(`  ${a.name}: ${a.angle.toFixed(1)}° (conf: ${a.confidence.toFixed(2)})`));
  });
});
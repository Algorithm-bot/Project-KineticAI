import { useCallback, useRef, useEffect } from 'react';
import type { JointAngle } from '@/types/pose';
import type { ExerciseConfig } from '@/types/exercise';
import { useSessionStore } from '@/stores/sessionStore';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'openai/gpt-oss-120b';

interface UseAICoachingOptions {
  exercise: ExerciseConfig | null;
  jointAnglesRef: React.RefObject<JointAngle[]>;
  enabled: boolean;
  intervalMs?: number;
}

const AI_COACHING_PROMPT = `
You are an expert fitness coach providing real-time feedback during a workout.
The user is doing: {exerciseName} ({exerciseDescription})

Current joint angles:
{jointAngles}

Current phase: {phase}
Rep count: {repCount}
Form score: {formScore}

Provide ONE concise coaching cue (max 15 words) focused on the most important correction needed right now.
Be encouraging but direct. No fluff. Examples:
- "Keep elbows tucked, don't swing"
- "Go deeper, full range of motion"
- "Straighten your back, neutral spine"
- "Control the descent, don't rush"
- "Perfect form! Keep it up"

Return ONLY the cue text, nothing else.
`;

function formatJointAngles(angles: JointAngle[]): string {
  return angles
    .filter(a => a.confidence > 0.5)
    .slice(0, 8)
    .map(a => `${a.name}: ${Math.round(a.angle)}°`)
    .join(', ');
}

export function useAICoaching({
  exercise,
  jointAnglesRef,
  enabled,
  intervalMs = 5000, // 5 seconds - less frequent to avoid API rate limits
}: UseAICoachingOptions) {
  const lastCallRef = useRef(0);
  const isProcessingRef = useRef(false);
  const sessionStore = useSessionStore();

  const generateAICue = useCallback(async () => {
    if (!enabled || !exercise || isProcessingRef.current) return;

    const now = Date.now();
    if (now - lastCallRef.current < intervalMs) return;

    const angles = jointAnglesRef.current;
    if (angles.length === 0) return;

    // Check if we're in an active session
    if (sessionStore.status !== 'active') return;

    isProcessingRef.current = true;
    lastCallRef.current = now;

    try {
      const apiKey = import.meta.env.VITE_GROQ_API_KEY;
      if (!apiKey) {
        console.warn('Groq API key not configured for AI coaching');
        return;
      }

      const jointAnglesText = formatJointAngles(angles);
      const phase = sessionStore.status; // Use session status as phase indicator
      const repCount = sessionStore.repCount;
      const formScore = sessionStore.currentFormScore;

      const prompt = AI_COACHING_PROMPT
        .replace('{exerciseName}', exercise.name)
        .replace('{exerciseDescription}', exercise.description)
        .replace('{jointAngles}', jointAnglesText)
        .replace('{phase}', phase)
        .replace('{repCount}', String(repCount))
        .replace('{formScore}', String(Math.round(formScore)));

      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [
            { role: 'system', content: 'You are a concise fitness coach. Return only the coaching cue text, max 15 words.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
          max_tokens: 50,
        }),
      });

      if (!response.ok) {
        console.error('AI coaching API error:', response.status);
        return;
      }

      const data = await response.json();
      const cueText = data.choices?.[0]?.message?.content?.trim();

      if (cueText && cueText.length > 5 && cueText.length < 100) {
        // Send to session store as AI-generated cue
        sessionStore.setCurrentCue({
          message: `🤖 ${cueText}`,
          severity: 'info',
          jointName: 'ai-coach',
          timestamp: now,
        });
      }
    } catch (error) {
      console.error('AI coaching error:', error);
    } finally {
      isProcessingRef.current = false;
    }
  }, [exercise, jointAnglesRef, enabled, intervalMs, sessionStore]);

  // Run AI coaching on interval during active session
  useEffect(() => {
    if (!enabled || !exercise) return;

    const interval = setInterval(() => {
      generateAICue();
    }, intervalMs);

    return () => clearInterval(interval);
  }, [enabled, exercise, intervalMs, generateAICue]);

  return { generateAICue };
}
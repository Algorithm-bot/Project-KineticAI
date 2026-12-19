import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModelPreference } from '@/types/exercise';

export type Theme = 'light' | 'dark' | 'system';

interface SettingsState {
  modelVariant: ModelPreference;
  showAngles: boolean;
  voiceCoaching: boolean;
  aiCoaching: boolean;
  cameraDeviceId: string | null;
  theme: Theme;
  setModelVariant: (variant: ModelPreference) => void;
  setShowAngles: (show: boolean) => void;
  setVoiceCoaching: (enabled: boolean) => void;
  setAICoaching: (enabled: boolean) => void;
  setCameraDeviceId: (deviceId: string | null) => void;
  setTheme: (theme: Theme) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      modelVariant: 'lite',
      showAngles: false,
      voiceCoaching: false,
      aiCoaching: false,
      cameraDeviceId: null,
      theme: 'system',
      setModelVariant: (variant) => set({ modelVariant: variant }),
      setShowAngles: (show) => set({ showAngles: show }),
      setVoiceCoaching: (enabled) => set({ voiceCoaching: enabled }),
      setAICoaching: (enabled) => set({ aiCoaching: enabled }),
      setCameraDeviceId: (deviceId) => set({ cameraDeviceId: deviceId }),
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'sahiform-settings' },
  ),
);
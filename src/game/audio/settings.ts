import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AudioSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

interface AudioSettingsState extends AudioSettings {
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setMusicVolume: (volume: number) => void;
  setSfxVolume: (volume: number) => void;
}

const defaults: AudioSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  musicVolume: 0.2,
  sfxVolume: 0.55,
};

const clampVolume = (volume: number) => Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0));

export const useAudioSettings = create<AudioSettingsState>()(persist(
  (set) => ({
    ...defaults,
    setMusicEnabled: (musicEnabled) => set({ musicEnabled }),
    setSfxEnabled: (sfxEnabled) => set({ sfxEnabled }),
    setMusicVolume: (musicVolume) => set({ musicVolume: clampVolume(musicVolume) }),
    setSfxVolume: (sfxVolume) => set({ sfxVolume: clampVolume(sfxVolume) }),
  }),
  {
    name: "learning-world-audio-settings-v1",
    partialize: ({ musicEnabled, sfxEnabled, musicVolume, sfxVolume }) => ({
      musicEnabled, sfxEnabled, musicVolume, sfxVolume,
    }),
    merge: (persistedState, currentState) => {
      const saved = persistedState as Partial<AudioSettings> | undefined;
      return {
        ...currentState,
        musicEnabled: typeof saved?.musicEnabled === "boolean" ? saved.musicEnabled : defaults.musicEnabled,
        sfxEnabled: typeof saved?.sfxEnabled === "boolean" ? saved.sfxEnabled : defaults.sfxEnabled,
        musicVolume: clampVolume(saved?.musicVolume ?? defaults.musicVolume),
        sfxVolume: clampVolume(saved?.sfxVolume ?? defaults.sfxVolume),
      };
    },
  },
));

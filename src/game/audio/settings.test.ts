import { beforeEach, describe, expect, it } from "vitest";
import { useAudioSettings } from "./settings";

describe("offline audio preferences", () => {
  beforeEach(() => {
    useAudioSettings.setState({
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.2,
      sfxVolume: 0.55,
    });
  });

  it("toggles music and sound effects independently", () => {
    useAudioSettings.getState().setMusicEnabled(false);
    expect(useAudioSettings.getState().musicEnabled).toBe(false);
    expect(useAudioSettings.getState().sfxEnabled).toBe(true);
    useAudioSettings.getState().setSfxEnabled(false);
    expect(useAudioSettings.getState().sfxEnabled).toBe(false);
  });

  it("clamps volume values to the supported range", () => {
    useAudioSettings.getState().setMusicVolume(1.5);
    useAudioSettings.getState().setSfxVolume(-0.2);
    expect(useAudioSettings.getState().musicVolume).toBe(1);
    expect(useAudioSettings.getState().sfxVolume).toBe(0);
  });
});

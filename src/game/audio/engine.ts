import { useAudioSettings } from "./settings";

export type AudioScene = "world" | "boss";
export type GameSfx = "correct" | "wrong" | "bossHit" | "bossAttack" | "timeout" | "shield" | "victory" | "click";

let context: AudioContext | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicSource: AudioBufferSourceNode | null = null;
let currentScene: AudioScene = "world";
let playingScene: AudioScene | null = null;
let unlocked = false;

function ensureAudioGraph(): AudioContext {
  if (!context) {
    const AudioContextConstructor = window.AudioContext;
    context = new AudioContextConstructor();
    musicGain = context.createGain();
    sfxGain = context.createGain();
    musicGain.connect(context.destination);
    sfxGain.connect(context.destination);
  }
  return context;
}

function synthesizeMusic(scene: AudioScene, audio: AudioContext): AudioBuffer {
  const sampleRate = audio.sampleRate;
  const beat = scene === "boss" ? 60 / 132 : 60 / 100;
  const duration = beat * 16;
  const buffer = audio.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
  const data = buffer.getChannelData(0);
  const melody = scene === "boss"
    ? [220, 261.63, 293.66, 349.23, 392, 349.23, 293.66, 261.63, 220, 261.63, 329.63, 392, 349.23, 329.63, 293.66, 261.63]
    : [261.63, 329.63, 392, 440, 392, 329.63, 293.66, 349.23, 392, 523.25, 440, 392, 349.23, 329.63, 293.66, 261.63];
  const bass = scene === "boss" ? [110, 130.81, 98, 116.54] : [130.81, 98, 110, 146.83];

  const addNote = (frequency: number, start: number, length: number, volume: number, triangle = false) => {
    const startSample = Math.floor(start * sampleRate);
    const endSample = Math.min(data.length, Math.floor((start + length) * sampleRate));
    for (let index = startSample; index < endSample; index += 1) {
      const time = (index - startSample) / sampleRate;
      const progress = time / length;
      const attack = Math.min(1, time / 0.025);
      const release = Math.min(1, (1 - progress) / 0.18);
      const envelope = Math.max(0, Math.min(attack, release));
      const phase = 2 * Math.PI * frequency * time;
      const wave = triangle
        ? (2 / Math.PI) * Math.asin(Math.sin(phase))
        : Math.sin(phase) + 0.22 * Math.sin(phase * 2);
      data[index] = data[index]! + wave * volume * envelope;
    }
  };

  for (let step = 0; step < 16; step += 1) {
    addNote(melody[step]!, beat * step, beat * 0.72, scene === "boss" ? 0.095 : 0.075);
    if (step % 2 === 0) addNote(melody[step]! / 2, beat * step, beat * 0.9, 0.045, true);
    if (step % 4 === 0) addNote(bass[Math.floor(step / 4)]!, beat * step, beat * 3.4, scene === "boss" ? 0.12 : 0.09, true);
  }

  let peak = 0;
  for (let index = 0; index < data.length; index += 1) peak = Math.max(peak, Math.abs(data[index]!));
  if (peak > 0.85) {
    const scale = 0.85 / peak;
    for (let index = 0; index < data.length; index += 1) data[index] = data[index]! * scale;
  }
  return buffer;
}

function stopMusic(fadeSeconds = 0.12) {
  if (!context || !musicGain || !musicSource) return;
  const now = context.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setTargetAtTime(0, now, Math.max(0.01, fadeSeconds / 3));
  const source = musicSource;
  musicSource = null;
  playingScene = null;
  try { source.stop(now + fadeSeconds); } catch { /* already stopped */ }
}

function startMusic(scene: AudioScene) {
  currentScene = scene;
  if (!context || !musicGain || !unlocked) return;
  const settings = useAudioSettings.getState();
  if (!settings.musicEnabled || settings.musicVolume <= 0) {
    stopMusic();
    return;
  }
  if (musicSource && playingScene === scene) return;
  stopMusic(0.08);
  const source = context.createBufferSource();
  source.buffer = synthesizeMusic(scene, context);
  source.loop = true;
  source.connect(musicGain);
  musicSource = source;
  playingScene = scene;
  const now = context.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(0, now);
  musicGain.gain.setTargetAtTime(settings.musicVolume, now + 0.08, 0.06);
  source.start(now + 0.08);
}

function playTone(frequency: number, duration: number, startOffset = 0, wave: OscillatorType = "triangle", volume = 0.16, endFrequency?: number) {
  if (!context || !sfxGain) return;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const start = context.currentTime + startOffset;
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(volume, start + Math.min(0.018, duration * 0.2));
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope);
  envelope.connect(sfxGain);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export async function unlockGameAudio(): Promise<void> {
  try {
    const audio = ensureAudioGraph();
    if (audio.state === "suspended") await audio.resume();
    unlocked = true;
    applyAudioSettings();
    startMusic(currentScene);
  } catch {
    // Audio is optional; blocked or unsupported audio must never block gameplay.
  }
}

export function setAudioScene(scene: AudioScene): void {
  if (unlocked) startMusic(scene);
  else currentScene = scene;
}

export function applyAudioSettings(): void {
  if (!context || !musicGain || !sfxGain) return;
  const settings = useAudioSettings.getState();
  const now = context.currentTime;
  musicGain.gain.setTargetAtTime(settings.musicEnabled ? settings.musicVolume : 0, now, 0.04);
  sfxGain.gain.setTargetAtTime(settings.sfxEnabled ? settings.sfxVolume : 0, now, 0.025);
  if (settings.musicEnabled && unlocked && (!musicSource || playingScene !== currentScene)) startMusic(currentScene);
  if (!settings.musicEnabled) stopMusic();
}

export function playGameSfx(effect: GameSfx): void {
  if (!unlocked || !context || !useAudioSettings.getState().sfxEnabled) return;
  switch (effect) {
    case "correct":
      playTone(523.25, 0.11, 0, "square", 0.12);
      playTone(659.25, 0.14, 0.09, "square", 0.11);
      playTone(783.99, 0.18, 0.2, "triangle", 0.12);
      break;
    case "wrong":
      playTone(330, 0.16, 0, "sawtooth", 0.12, 220);
      playTone(196, 0.2, 0.12, "triangle", 0.1);
      break;
    case "bossHit":
      playTone(620, 0.08, 0, "square", 0.14, 220);
      playTone(150, 0.18, 0.04, "sawtooth", 0.1, 75);
      break;
    case "bossAttack":
      playTone(180, 0.24, 0, "sawtooth", 0.16, 65);
      playTone(95, 0.28, 0.1, "triangle", 0.1, 48);
      break;
    case "timeout":
      playTone(440, 0.14, 0, "square", 0.12, 330);
      playTone(330, 0.2, 0.16, "square", 0.12, 220);
      break;
    case "shield":
      playTone(392, 0.1, 0, "triangle", 0.12);
      playTone(587.33, 0.14, 0.08, "sine", 0.13);
      playTone(783.99, 0.22, 0.18, "sine", 0.12);
      break;
    case "victory":
      playTone(523.25, 0.15, 0, "triangle", 0.14);
      playTone(659.25, 0.15, 0.13, "triangle", 0.14);
      playTone(783.99, 0.2, 0.26, "triangle", 0.15);
      playTone(1046.5, 0.38, 0.42, "sine", 0.13);
      break;
    case "click":
      playTone(720, 0.055, 0, "square", 0.07, 560);
      break;
  }
}

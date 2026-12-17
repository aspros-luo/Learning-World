# Offline audio system

## Design

All audio is synthesized locally with the Web Audio API. The game does not download music or sound files, and gameplay has no network dependency.

- World exploration uses a calm, original chiptune loop.
- Boss encounters switch to a faster, darker original loop.
- SFX cover correct/wrong answers, Boss hits and counterattacks, timeouts, shields, victory and UI clicks.
- Music and SFX have independent enable switches and volume levels.
- Preferences are stored separately from learner profiles because sound preference belongs to the device, not a child’s learning record.

## Browser behavior

Browsers generally block autoplay until a user gesture. The Start Screen's “进入奇幻大陆” button creates/resumes the audio context and starts the selected scene. If audio is unavailable or blocked, gameplay continues normally without throwing.

The Boss music scene follows the active Boss ID. Leaving, winning or losing a Boss encounter returns to the world track.

## Files

- `src/game/audio/engine.ts`: audio graph, procedural loops, scene switching and SFX synthesis.
- `src/game/audio/settings.ts`: persisted music/SFX toggles and volume settings.
- `src/game/ui/Hud.tsx`: unlock gesture, scene routing and controls.
- `src/game/ui/LearningStudio.tsx`: answer and combat sound triggers.

## Deferred polish

- Add interaction sounds for NPC dialogue, collecting items, quest completion and chapter transitions.
- Add more musical variation and layered instrumentation after device playtesting.
- Verify audio latency, volume balance and mobile Safari behavior on Mac, iPad and touch devices.

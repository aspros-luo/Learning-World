// Per-frame input shared by keyboard, joystick and camera drag. Never React state.
export const input = {
  keys: new Set<string>(),
  joyX: 0,
  joyY: 0,
};
export const cam = { yaw: 0.35, pitch: 0.55, dist: 9 };
// Live player position, written every frame by the player.
export const playerLive = { x: 0, z: 0, rot: 0 };
import { move } from "./world.js";
// Shared, time-based movement. Small substeps prevent tunnelling through walls.
export function stepPlayer(p, input, dt, frozen = false) {
  if (frozen) {
    p.vx = p.vz = p.vy = 0;
    p.sprinting = false;
    return;
  }
  dt = Math.max(0, Math.min(dt, 0.1));
  p.yaw = input.yaw ?? p.yaw ?? 0;
  p.crouch = !!input.crouch;
  const forward = input.forward || 0,
    side = input.side || 0;
  const length = Math.max(1, Math.hypot(forward, side));
  const moving = !!(forward || side);
  // Latch exhaustion instead of oscillating between run/walk near zero energy.
  p.stamina = Math.max(0, Math.min(100, p.stamina ?? 100));
  if (p.stamina <= 0) p.exhausted = true;
  if (p.exhausted && p.stamina >= 25 && !input.sprint) p.exhausted = false;
  const running = !!(input.sprint && !p.exhausted && p.stamina > 0 && !p.crouch && moving);
  p.sprinting = running;
  const speed = p.crouch ? 2 : running ? 8 : 4.5;
  const tx =
    ((Math.sin(p.yaw) * forward + Math.cos(p.yaw) * side) / length) * speed;
  const tz =
    ((Math.cos(p.yaw) * forward - Math.sin(p.yaw) * side) / length) * speed;
  if (input.jump && !p.jumpHeld && p.y === 0 && !p.crouch) p.vy = 6;
  p.jumpHeld = !!input.jump;
  const steps = Math.max(1, Math.ceil(dt / 0.01)),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const decelerating = Math.hypot(p.vx || 0, p.vz || 0) > speed;
    const blend = 1 - Math.exp(-(moving ? decelerating ? 7 : 12 : 20) * h);
    p.vx = (p.vx || 0) + (tx - (p.vx || 0)) * blend;
    p.vz = (p.vz || 0) + (tz - (p.vz || 0)) * blend;
    const x = p.x,
      z = p.z;
    move(p, p.vx * h, p.vz * h);
    if (p.x === x) p.vx = 0;
    if (p.z === z) p.vz = 0;
    p.vy = (p.vy || 0) - 18 * h;
    p.y = Math.max(0, p.y + p.vy * h);
    if (p.y === 0) p.vy = 0;
  }
  if (running) {
    p.stamina = Math.max(0, p.stamina - 20 * dt);
    p.recoveryDelay = .65;
    if (p.stamina === 0) { p.exhausted = true; p.sprinting = false; }
  } else {
    const recoverTime = Math.max(0, dt - (p.recoveryDelay || 0));
    p.recoveryDelay = Math.max(0, (p.recoveryDelay || 0) - dt);
    p.stamina = Math.min(100, p.stamina + 13 * recoverTime);
  }
}

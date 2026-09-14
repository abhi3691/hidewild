import { move } from "./world.js";
// Shared, time-based movement. Small substeps prevent tunnelling through walls.
export function stepPlayer(p, input, dt, frozen = false) {
  if (frozen) {
    p.vx = p.vz = p.vy = 0;
    return;
  }
  dt = Math.max(0, Math.min(dt, 0.1));
  p.yaw = input.yaw ?? p.yaw ?? 0;
  p.crouch = !!input.crouch;
  const forward = input.forward || 0,
    side = input.side || 0;
  const length = Math.max(1, Math.hypot(forward, side));
  const moving = !!(forward || side);
  const running = input.sprint && p.stamina > 1 && !p.crouch && moving;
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
    const blend = 1 - Math.exp(-(moving ? 12 : 20) * h);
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
  p.stamina = Math.max(0, Math.min(100, p.stamina + (running ? -20 : 13) * dt));
}

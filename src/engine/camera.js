// Camera director: every shot type is a pure function of shot progress `k` (0..1).
// yaw 0 faces +z, which is the default camera side.

export function dirFromYaw(yaw) {
  return [Math.sin(yaw), Math.cos(yaw)];
}

export function computeCamera(cam, actors, k, t) {
  const c = Object.assign({ dist: 3.2, height: 1.5, fov: 44, look: 1.35 }, cam || {});
  const a = actors[c.a] || Object.values(actors)[0] || { x: 0, z: 0, y0: 0, h: 1, yaw: 0 };
  const b = actors[c.b];
  const ax = a.x, az = a.z;
  const base = a.y0 || 0;
  const H = a.h || 1;
  const [fx, fz] = dirFromYaw(a.yaw || 0);
  const drift = (n) => Math.sin(t * 0.7 + n) * 0.03 + Math.sin(t * 1.9 + n * 2) * 0.01;
  const push = 1 - 0.05 * k;

  let pos, target, fov = c.fov;

  switch (c.type) {
    case 'wide': {
      const at = c.at || [ax * 0.25, 5.2, az + 16];
      pos = [at[0] + drift(1), at[1] + drift(2), at[2] - 1.6 * k];
      target = c.target || [ax * 0.5, base + 2.2, az - 4];
      fov = c.fov || 50;
      break;
    }
    case 'close': {
      const d = (c.dist || 2.9) * push;
      pos = [ax + fx * d, base + H * 1.95 + drift(3) * 0.03, az + fz * d];
      target = [ax, base + H * 1.85, az];
      fov = c.fov || 38;
      break;
    }
    case 'low': {
      const d = c.dist * push;
      pos = [ax + fx * d, c.height + drift(4) * 0.02, az + fz * d];
      target = [ax, base + H * 1.9, az];
      fov = c.fov || 42;
      break;
    }
    case 'follow': {
      const d = c.dist * push;
      pos = [ax - fx * d, base + c.height + drift(5) * 0.03, az - fz * d];
      target = [ax + fx * 1.4, base + H * 1.3, az + fz * 1.4];
      fov = c.fov || 46;
      break;
    }
    case 'two': {
      if (!b) return computeCamera({ ...c, type: 'medium' }, actors, k, t);
      const mx = (ax + b.x) / 2, mz = (az + b.z) / 2;
      const dx = b.x - ax, dz = b.z - az;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      const d = (c.dist || 4.8) * push;
      const side = c.side === -1 ? -1 : 1;
      pos = [mx + nx * d * side, base + c.height + drift(6) * 0.03, mz + nz * d * side];
      target = [mx, base + H * 1.4, mz];
      fov = c.fov || 42;
      break;
    }
    case 'over': {
      const who = b || a;
      const [bx, bz] = dirFromYaw(who.yaw || 0);
      const h = Math.hypot(who.x - ax, who.z - az) || 1;
      const ux = (ax - who.x) / h, uz = (az - who.z) / h;
      pos = [
        who.x + bx * 0.55 - ux * 0.55 + ux * 0.85,
        (who.y0 || 0) + (who.h || 1) * 2.0 + drift(7) * 0.02,
        who.z + bz * 0.55 - uz * 0.55 + uz * 0.85,
      ];
      target = [ax, base + H * 1.9, az];
      fov = c.fov || 40;
      break;
    }
    case 'orbit': {
      const d = (c.dist || 4.4) * push;
      const from = (c.from ?? -35) * (Math.PI / 180);
      const to = (c.to ?? 25) * (Math.PI / 180);
      const ang = from + (to - from) * k;
      pos = [ax + Math.sin(ang) * d, base + c.height + drift(9) * 0.02, az + Math.cos(ang) * d];
      target = [ax, base + H * 1.4, az];
      fov = c.fov || 44;
      break;
    }
    case 'medium':
    default: {
      const d = c.dist * push;
      pos = [ax + fx * d, base + c.height + drift(8) * 0.02, az + fz * d];
      target = [ax, base + H * c.look, az];
      fov = c.fov || 42;
    }
  }

  const focus = Math.hypot(pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]);
  return { pos, target, fov, focus };
}

// Refresh-token rotation with reuse detection (in memory; swap the Map for Redis or Postgres).
import crypto from "node:crypto";

export function createStore() {
  const tokens = new Map(); // token -> { family, used }
  const revoked = new Set(); // revoked families
  const mint = (family) => { const t = crypto.randomBytes(32).toString("hex"); tokens.set(t, { family, used: false }); return t; };
  return {
    login: () => mint(crypto.randomUUID()),
    refresh(token) {
      const r = tokens.get(token);
      if (!r || revoked.has(r.family)) return null;
      if (r.used) { revoked.add(r.family); return null; } // old token replayed: assume theft, kill the whole family
      r.used = true;
      return mint(r.family);
    },
  };
}

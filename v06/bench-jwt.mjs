// S18 / L6: cost of checking a stateless JWT vs a Redis session lookup, per request, on one machine (loopback).
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { createClient } from "redis";
import { median } from "./lib.mjs";

const N = 20000;
const payload = { sub: "user-123", role: "admin" };
const hs = jwt.sign(payload, "secret-secret-secret-secret", { algorithm: "HS256", expiresIn: "15m" });
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const rs = jwt.sign(payload, privateKey, { algorithm: "RS256", expiresIn: "15m" });

const perOpMicros = (fn) => { // median of 5 batches of N ops, microseconds per op
  const t = [];
  for (let b = 0; b < 5; b++) { const s = performance.now(); for (let i = 0; i < N; i++) fn(); t.push(((performance.now() - s) * 1000) / N); }
  return median(t);
};
console.log(`node ${process.version} ${process.platform}/${process.arch}; ${N} ops per batch, median of 5 batches`);
console.log(`JWT verify HS256: ${perOpMicros(() => jwt.verify(hs, "secret-secret-secret-secret")).toFixed(1)} us/op`);
console.log(`JWT verify RS256 (2048-bit): ${perOpMicros(() => jwt.verify(rs, publicKey)).toFixed(1)} us/op`);

const redis = createClient({ url: "redis://127.0.0.1:56380" });
await redis.connect();
await redis.set("sess:abc", JSON.stringify(payload));
const t = [];
for (let b = 0; b < 5; b++) { const s = performance.now(); for (let i = 0; i < N; i++) await redis.get("sess:abc"); t.push(((performance.now() - s) * 1000) / N); }
console.log(`Redis GET session (awaited one by one, loopback): ${median(t).toFixed(1)} us/op`);
await redis.quit();

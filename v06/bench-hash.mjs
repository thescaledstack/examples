// S16: time to hash one password, bcrypt cost 8..14 (native), median of 5. Each +1 cost doubles the work.
import bcrypt from "bcrypt";
import { median, PASSWORD } from "./lib.mjs";

console.log(`node ${process.version} ${process.platform}/${process.arch}`);
console.log("cost | median ms (5 runs) | x vs previous");
let prev;
for (let cost = 8; cost <= 14; cost++) {
  await bcrypt.hash(PASSWORD, cost); // warm up
  const t = [];
  for (let i = 0; i < 5; i++) { const s = performance.now(); await bcrypt.hash(PASSWORD, cost); t.push(performance.now() - s); }
  const m = median(t);
  console.log(`${String(cost).padStart(4)} | ${m.toFixed(1).padStart(10)} | ${prev ? (m / prev).toFixed(2) : "-"}`);
  prev = m;
}

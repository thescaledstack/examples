// Login server for bench-block.mjs. Usage: node server.mjs <variant>. /login verifies a password, /ping does nothing.
import http from "node:http";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import bcryptjs from "bcryptjs";
import { PASSWORD } from "./lib.mjs";

const variant = process.argv[2];
const COST = 10;
const salt = crypto.randomBytes(16);
const scryptAsync = (pw) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? rej(e) : res(k))));

const stored = {
  "bcrypt-native": await bcrypt.hash(PASSWORD, COST),
  "bcrypt-native-sync": bcrypt.hashSync(PASSWORD, COST),
  "bcryptjs": await bcryptjs.hash(PASSWORD, COST),
  "scrypt": crypto.scryptSync(PASSWORD, salt, 64),
  "scrypt-sync": crypto.scryptSync(PASSWORD, salt, 64),
}[variant];
if (!stored) throw new Error(`unknown variant ${variant}`);

const verify = {
  "bcrypt-native": (pw) => bcrypt.compare(pw, stored),
  "bcrypt-native-sync": (pw) => bcrypt.compareSync(pw, stored),
  "bcryptjs": (pw) => bcryptjs.compare(pw, stored),
  "scrypt": async (pw) => crypto.timingSafeEqual(await scryptAsync(pw), stored),
  "scrypt-sync": (pw) => crypto.timingSafeEqual(crypto.scryptSync(pw, salt, 64), stored),
}[variant];

http.createServer(async (req, res) => {
  if (req.url === "/ping") return res.end("ok");
  let body = "";
  for await (const c of req) body += c;
  const ok = await verify(JSON.parse(body).password);
  res.statusCode = ok ? 200 : 401;
  res.end(ok ? "ok" : "no");
}).listen(3060, () => console.log("ready"));

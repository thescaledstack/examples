// M1 (no login needed): start each MCP server from configs/mcp-6.json, send tools/list over stdio JSON-RPC,
// report tool count and the byte size of the tool definitions (name + description + input schema) the agent must carry.
// This is the SIZE of the definitions, not tokens: tokens are measured by bench-context.mjs (needs a signed-in agent CLI).
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";

mkdirSync("work/empty", { recursive: true }); // the filesystem server is pointed at this folder

const cfg = JSON.parse(readFileSync("configs/mcp-6.json", "utf8")).mcpServers;
const bytes = (v) => Buffer.byteLength(JSON.stringify(v));

function listTools(name, { command, args }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });
    let buf = "", done = false;
    const finish = (fn, v) => { if (!done) { done = true; clearTimeout(timer); child.kill(); fn(v); } };
    const timer = setTimeout(() => finish(reject, new Error(`${name}: timeout`)), 30000);
    const send = (o) => child.stdin.write(JSON.stringify(o) + "\n");
    child.on("error", (e) => finish(reject, e));
    child.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith("{")) continue;
        const m = JSON.parse(line);
        if (m.id === 1) { send({ jsonrpc: "2.0", method: "notifications/initialized" }); send({ jsonrpc: "2.0", id: 2, method: "tools/list" }); }
        if (m.id === 2) finish(resolve, m.result.tools);
      }
    });
    send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "v07-bench", version: "1.0.0" } } });
  });
}

console.log(`node ${process.version} ${process.platform}/${process.arch}`);
console.log("server | tools | definition bytes | bytes per tool");
const rows = {};
for (const [name, spec] of Object.entries(cfg)) {
  const tools = await listTools(name, spec);
  rows[name] = { n: tools.length, b: bytes(tools) };
  console.log(`${name} | ${tools.length} | ${rows[name].b} | ${Math.round(rows[name].b / tools.length)}`);
}
for (const set of ["mcp-1", "mcp-3", "mcp-6"]) {
  const names = Object.keys(JSON.parse(readFileSync(`configs/${set}.json`, "utf8")).mcpServers);
  console.log(`${set} (${names.join("+")}) | ${names.reduce((s, n) => s + rows[n].n, 0)} tools | ${names.reduce((s, n) => s + rows[n].b, 0)} bytes`);
}

import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

export const CLAUDE = process.env.CLAUDE_BIN || join(homedir(), "Library/Application Support/Claude/claude-code/2.1.337/f5064fa63cce/claude.app/Contents/MacOS/claude");
export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/** Run one headless agent call and return the parsed JSON result. Exits with the agent's own error if it is not signed in. */
export function runAgent({ prompt, cwd, mcp, extra = [], tools = "" }) {
  const r = spawnSync(CLAUDE, ["-p", prompt, "--output-format", "json", "--strict-mcp-config", "--mcp-config", mcp, "--no-session-persistence", "--setting-sources", "project", "--tools", tools, ...extra],
    { cwd, encoding: "utf8", timeout: 300000 });
  let j;
  try { j = JSON.parse(r.stdout); } catch { console.error("not JSON:", r.stdout.slice(0, 300), r.stderr.slice(0, 300)); process.exit(1); }
  if (j.is_error) { console.error("agent error:", j.result); process.exit(1); }
  return j;
}
export const inputTokens = (j) => j.usage.input_tokens + j.usage.cache_creation_input_tokens + j.usage.cache_read_input_tokens;

/** configs/<name>.json uses repo-relative paths; the agent runs from another folder, so write an absolute copy into work/ (git-ignored). */
export function mcpConfig(name) {
  const cfg = JSON.parse(readFileSync(`configs/${name}.json`, "utf8"));
  for (const spec of Object.values(cfg.mcpServers)) spec.args = spec.args.map((a) => (/^(node_modules|work)\//.test(a) ? resolve(a) : a));
  mkdirSync("work", { recursive: true });
  const out = resolve(`work/cfg-${name}.json`);
  writeFileSync(out, JSON.stringify(cfg, null, 2));
  return out;
}

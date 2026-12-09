// M1 + M2: input tokens used by a trivial prompt with 0 / 1 / 3 / 6 MCP servers, and with a Skill installed (idle).
// Needs a signed-in agent CLI. The prompt is identical every time, so differences = what the tool/skill definitions add.
import { mkdirSync, cpSync, rmSync } from "node:fs";
import { runAgent, inputTokens, median, mcpConfig } from "./lib.mjs";

const PROMPT = "Reply with the single word ok.";
const RUNS = 3;
const measure = (cwd, mcp, tools = "") => { const t = []; let model; for (let i = 0; i < RUNS; i++) { const j = runAgent({ prompt: PROMPT, cwd, mcp, tools }); t.push(inputTokens(j)); model = Object.keys(j.modelUsage)[0]; } return { t, m: median(t), model }; };

mkdirSync("work/empty", { recursive: true });
console.log("servers | input tokens per run | median");
for (const n of [0, 1, 3, 6]) { const r = measure("work/empty", mcpConfig(`mcp-${n}`)); console.log(`${n} | ${r.t.join(", ")} | ${r.m} (${r.model})`); }

rmSync("work/skilltest", { recursive: true, force: true });
mkdirSync("work/skilltest/.claude/skills", { recursive: true });
cpSync("skills/postgres-debug", "work/skilltest/.claude/skills/postgres-debug", { recursive: true });
// the Skill tool must be enabled for installed skills to be listed; the control run has the same tool and no skills
const base = measure("work/empty", mcpConfig("mcp-0"), "Skill"), withSkill = measure("work/skilltest", mcpConfig("mcp-0"), "Skill");
console.log(`skill installed, not triggered | ${withSkill.t.join(", ")} | ${withSkill.m} vs ${base.m} without = +${withSkill.m - base.m}`);

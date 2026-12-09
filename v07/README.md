# v07: what MCP connectors and Skills cost an AI agent

Demo for The Scaled Stack AI series (script `scripts/ai01-mcp-skills-agent-context-cost.md`). Results and status: [BENCHMARK.md](BENCHMARK.md).

```bash
npm install
npm run bench:tools    # tool counts + definition sizes of 6 MCP servers (no login needed)
npm run up             # Postgres 18 (local, throwaway data), needed by the agent runs
npm run bench:context  # tokens with 0/1/3/6 servers, Skill idle (needs a signed-in Claude Code CLI)
npm run bench:agent    # read-only Postgres task + prompt-injection canary (needs a signed-in Claude Code CLI)
npm run down
```
Needs Node 22+, Docker, and Claude Code (set `CLAUDE_BIN` if it is not at the desktop-app path in `lib.mjs`). Local data only; the passwords in `docker-compose.yml` and `sql/` are throwaway.

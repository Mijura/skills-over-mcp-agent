# Skills over MCP: a small agent

An agent built with [Mozaik Agent](https://github.com/jigjoy-ai/mozaik-agent) that has no skills of its own. It connects to an MCP server, sees which skills it offers, and loads one when a message needs it.

The server is [skills-over-mcp-demo](https://github.com/olaservo/skills-over-mcp-demo) by [Ola Hungerford](https://github.com/olaservo). This repository contains only the agent.

The two work together with no extra configuration: the agent connects to `http://127.0.0.1:3000/mcp` by default, which is where Ola's server listens. To run both locally, you need Node.js 22.9 or later, an OpenAI API key, and two terminals.

## 1. Start Ola's MCP server

```bash
git clone https://github.com/olaservo/skills-over-mcp-demo.git
cd skills-over-mcp-demo
npm install
npm run build
npm run start:http
```

It listens on `http://127.0.0.1:3000/mcp`. Leave it running; `Ctrl+C` stops it.

## 2. Run the agent

In a second terminal, outside the server's folder:

```bash
git clone https://github.com/Mijura/skills-over-mcp-agent.git
cd skills-over-mcp-agent
npm install
cp .env.example .env   # then add your OPENAI_API_KEY
npm start -- "Write release notes for v1.2.0: added dark mode, fixed a login crash"
```

The log shows when the skill and its template are loaded:

```
[skills/list] tabletop-dice, mcp-glossary, release-notes-writer

You: Write release notes for v1.2.0: added dark mode, fixed a login crash

[resources/read] skill://release-notes-writer/SKILL.md
[resources/read] skill://release-notes-writer/templates/release-notes-template.md

Agent: ...
```

Each of the demo's listed skills can be triggered by a matching message:

| Message | Skill loaded |
|---|---|
| `Write release notes for v1.2.0: added dark mode, fixed a login crash` | `release-notes-writer`, plus its template file |
| `Give me the MCP glossary` | `mcp-glossary` |
| `Roll 2d6+3 for me` | `tabletop-dice` |

If you see `Could not connect to http://127.0.0.1:3000/mcp`, the server from step 1 is not running. If port 3000 is taken, start the server with `npm run start:http -- --port 3001` and set `MCP_URL=http://127.0.0.1:3001/mcp` in `.env`.

To use another server that supports the MCP Skills extension, set `MCP_URL` in `.env`.

## How it works

1. **Connect** to the MCP server.
2. **Discover** its skills with `skills/list`. The model sees only their names and descriptions.
3. **Load** a skill with `resources/read` when the model calls the `load_skill` tool.
4. **Answer** by following the loaded instructions.

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Connects the pieces and prints the answer |
| [`src/skill-library.ts`](src/skill-library.ts) | Lists and reads the skills on the MCP server |
| [`src/load-skill-tool.ts`](src/load-skill-tool.ts) | The `load_skill` tool |
| [`src/skill-agent.ts`](src/skill-agent.ts) | The agent: each inference and tool call is an instruction in a Mozaik loop |

## Learn more

- [Mozaik Agent](https://github.com/jigjoy-ai/mozaik-agent), the agent harness used here
- [Skills over MCP](https://www.youtube.com/watch?v=3oHLjC3wZNE), a talk by Ola Hungerford
- [SEP-2640: Skills Extension](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/seps/2640-skills-extension.md)

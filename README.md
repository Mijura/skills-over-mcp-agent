# Skills over MCP: a small agent

An OpenAI agent that has no skills of its own. It connects to an MCP server, sees which skills it offers, and loads one when a message needs it.

The server is [skills-over-mcp-demo](https://github.com/olaservo/skills-over-mcp-demo) by [Ola Hungerford](https://github.com/olaservo). This repository contains only the agent.

## 1. Start Ola's MCP server

```bash
git clone https://github.com/olaservo/skills-over-mcp-demo.git
cd skills-over-mcp-demo
npm install
npm run build
npm run start:http
```

It listens on `http://127.0.0.1:3000/mcp`.

## 2. Run the agent

In a second terminal, with Node.js 22 or later:

```bash
git clone https://github.com/Mijura/skills-over-mcp-agent.git
cd skills-over-mcp-agent
npm install
cp .env.example .env   # then add your OPENAI_API_KEY
npm start -- "Give me the MCP glossary"
```

The log shows when the skill is loaded:

```
[skills/list] tabletop-dice, mcp-glossary, release-notes-writer

You: Give me the MCP glossary

[resources/read] skill://mcp-glossary/SKILL.md

Agent: ...
```

To use another server that supports the MCP Skills extension, set `MCP_URL` in `.env`.

## How it works

Everything is in [`agent.ts`](agent.ts):

1. **Connect** to the MCP server.
2. **Discover** its skills with `skills/list`. The model sees only their names and descriptions.
3. **Load** a skill with `resources/read` when the model calls the `load_skill` tool.
4. **Answer** by following the loaded instructions.

## Learn more

- [Skills over MCP](https://www.youtube.com/watch?v=3oHLjC3wZNE), a talk by Ola Hungerford
- [SEP-2640: Skills Extension](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/seps/2640-skills-extension.md)

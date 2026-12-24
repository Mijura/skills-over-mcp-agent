# Skills over MCP: a small agent

A Claude agent that has no skills on its own filesystem. It discovers them on an MCP server and loads one when a message needs it.

The skills come from [skills-over-mcp-demo](https://github.com/olaservo/skills-over-mcp-demo) by [Ola Hungerford](https://github.com/olaservo). `npm install` fetches that server from GitHub, and the agent starts it for you.

## Setup

You need Node.js 22 or later and git.

```bash
git clone https://github.com/Mijura/skills-over-mcp-agent.git
cd skills-over-mcp-agent
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

## Run

```bash
npm start -- "Give me the MCP glossary"
```

The log shows when the skill is loaded:

```
[skills/list] tabletop-dice, mcp-glossary, release-notes-writer

You: Give me the MCP glossary

[resources/read] skill://mcp-glossary/SKILL.md (verified: true)

Agent: ...
```

Other messages to try:

```bash
npm start -- "Roll 2d6+3"
npm start -- "Write release notes: added dark mode, removed the v1 API"
```

Each run calls the Claude API, which is billed to your account.

## How it works

Everything is in [`agent.ts`](agent.ts):

1. **Connect** to the MCP server.
2. **Discover** its skills with `skills/list`. The model sees only their names and descriptions.
3. **Load** a skill with `resources/read` when the model calls the `load_skill` tool. The MCP SDK checks the file's size and digest against the listing.
4. **Answer** by following the loaded instructions.

## Learn more

- [Skills over MCP](https://www.youtube.com/watch?v=3oHLjC3wZNE), a talk by Ola Hungerford
- [SEP-2640: Skills Extension](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/seps/2640-skills-extension.md)

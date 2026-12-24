import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import OpenAI from "openai";

const MODEL = "gpt-6-luna";
const MCP_URL = process.env.MCP_URL ?? "http://127.0.0.1:3000/mcp";
const message =
  process.argv.slice(2).join(" ") ||
  "Write release notes for v1.2.0: added dark mode, fixed a login crash";

// 1. Connect to the MCP server.
const mcp = new Client(
  { name: "skills-over-mcp-agent", version: "0.1.0" },
  { versionNegotiation: { mode: "auto" } },
);
try {
  await mcp.connect(new StreamableHTTPClientTransport(new URL(MCP_URL)));
} catch (error) {
  console.error(`Could not connect to ${MCP_URL}. Is the MCP server running?`);
  console.error((error as Error).message);
  process.exit(1);
}

// 2. Discover: the model gets only the names and descriptions of the skills.
const server = new SkillsClient(mcp);
const { skills } = await server.list();
console.log(
  `[skills/list] ${skills.map((s) => s.frontmatter.name).join(", ")}`,
);

const instructions = `When a request matches a skill, load it first and follow it.
Skills:
${skills.map((s) => `- ${s.frontmatter.name}: ${s.frontmatter.description}`).join("\n")}`;

const loadSkillTool: OpenAI.Responses.FunctionTool = {
  type: "function",
  name: "load_skill",
  description: "Load a skill's instructions, or one of its supporting files.",
  strict: true,
  parameters: {
    type: "object",
    properties: {
      name: { type: "string", enum: skills.map((s) => s.frontmatter.name) },
      file: {
        type: ["string", "null"],
        description: "Supporting file, or null for SKILL.md",
      },
    },
    required: ["name", "file"],
    additionalProperties: false,
  },
};

// 3. Load: read a skill from the server and verify it against the listing.
async function loadSkill(json: string): Promise<string> {
  try {
    const { name, file } = JSON.parse(json);
    const skill = skills.find((s) => s.frontmatter.name === name)!;
    const { uri, text } = await server.read(skill, file ?? undefined);
    console.log(`[resources/read] ${uri}`);
    return text ?? "This file is not text.";
  } catch (error) {
    return `Could not load the skill: ${(error as Error).message}`;
  }
}

// 4. Agent loop: call the model until it answers without a tool call.
const openai = new OpenAI();
const input: OpenAI.Responses.ResponseInput = [
  { role: "user", content: message },
];
console.log(`\nYou: ${message}\n`);

for (let step = 0; step < 8; step++) {
  const response = await openai.responses.create({
    model: MODEL,
    instructions,
    input,
    tools: [loadSkillTool],
  });
  input.push(...(response.output as OpenAI.Responses.ResponseInput));

  const calls = response.output.filter((item) => item.type === "function_call");
  if (calls.length === 0) {
    console.log(`\nAgent: ${response.output_text}`);
    break;
  }
  for (const call of calls) {
    const output = await loadSkill(call.arguments);
    input.push({ type: "function_call_output", call_id: call.call_id, output });
  }
}

await mcp.close();

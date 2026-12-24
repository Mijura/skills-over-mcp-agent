import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import OpenAI from "openai";

const MODEL = "gpt-6-luna";
const message = process.argv.slice(2).join(" ") || "Give me the MCP glossary";

// 1. Connect to Ola's demo server. It runs locally as a child process.
const server = fileURLToPath(import.meta.resolve("skills-over-mcp-demo/src/index.ts"));
const mcp = new Client(
  { name: "skills-over-mcp-agent", version: "0.1.0" },
  { versionNegotiation: { mode: "auto" } },
);
await mcp.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["--import", import.meta.resolve("tsx"), server],
    stderr: "ignore",
  }),
);

try {
  // 2. Discover: the model gets only names and descriptions.
  const skillsClient = new SkillsClient(mcp);
  const { skills } = await skillsClient.list();
  console.log(`[skills/list] ${skills.map((s) => s.frontmatter.name).join(", ")}`);

  const instructions = [
    "You are a helpful assistant with access to skills.",
    "When a request matches a skill, load it first and follow its instructions.",
    "",
    "Available skills:",
    ...skills.map((s) => `- ${s.frontmatter.name}: ${s.frontmatter.description}`),
  ].join("\n");

  // 3. Load: read a skill from the server when the model asks for it. read()
  //    also verifies the file, and throws if it does not match the listing.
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
          description: "Relative path of a supporting file, or null for SKILL.md.",
        },
      },
      required: ["name", "file"],
      additionalProperties: false,
    },
  };

  async function loadSkill(json: string): Promise<string> {
    try {
      const { name, file } = JSON.parse(json) as { name: string; file: string | null };
      const skill = skills.find((s) => s.frontmatter.name === name);
      if (!skill) return `Unknown skill: ${name}`;
      const content = await skillsClient.read(skill, file ?? undefined);
      console.log(`[resources/read] ${content.uri} (verified: ${content.verified})`);
      return content.text ?? "This file is not text.";
    } catch (error) {
      return `Could not load the skill: ${(error as Error).message}`;
    }
  }

  // 4. The agent loop: call the model until it answers without a tool call.
  console.log(`\nYou: ${message}\n`);
  const openai = new OpenAI();
  const input: OpenAI.Responses.ResponseInput = [{ role: "user", content: message }];
  let answer = "";

  for (let step = 0; step < 8 && !answer; step++) {
    const response = await openai.responses.create({
      model: MODEL,
      instructions,
      input,
      tools: [loadSkillTool],
    });
    input.push(...(response.output as OpenAI.Responses.ResponseInput));

    const calls = response.output.filter((item) => item.type === "function_call");
    for (const call of calls) {
      input.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: await loadSkill(call.arguments),
      });
    }
    if (calls.length === 0) answer = response.output_text || "(empty answer)";
  }

  console.log(`\nAgent: ${answer || "(stopped after 8 steps)"}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await mcp.close();
}

import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { Client } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { z } from "zod";

const MODEL = "claude-opus-5-6";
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

  const system = [
    "You are a helpful assistant with access to skills.",
    "When a request matches a skill, load it first and follow its instructions.",
    "",
    "Available skills:",
    ...skills.map((s) => `- ${s.frontmatter.name}: ${s.frontmatter.description}`),
  ].join("\n");

  // 3. Load: read a skill from the server when the model asks for it. read()
  //    also verifies the file, and throws if it does not match the listing.
  const loadSkill = betaZodTool({
    name: "load_skill",
    description: "Load a skill's instructions, or one of its supporting files.",
    inputSchema: z.object({
      name: z.string().describe("Name of an available skill"),
      file: z
        .string()
        .optional()
        .describe("Relative path of a supporting file. Omit it to load SKILL.md."),
    }),
    run: async ({ name, file }) => {
      const skill = skills.find((s) => s.frontmatter.name === name);
      if (!skill) throw new Error(`Unknown skill: ${name}`);
      const content = await skillsClient.read(skill, file);
      console.log(`[resources/read] ${content.uri} (verified: ${content.verified})`);
      return content.text ?? "This file is not text.";
    },
  });

  // 4. Run the agent loop until the model has its answer.
  console.log(`\nYou: ${message}\n`);
  const reply = await new Anthropic().beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    max_iterations: 8,
    output_config: { effort: "low" },
    // If a safety classifier declines a request, retry it on another model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thread: false,
    system,
    tools: [loadSkill],
    messages: [{ role: "user", content: message }],
  });

  const answer = reply.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  console.log(`\nAgent: ${answer || `(no answer, stop reason: ${reply.stop_reason})`}`);
} catch (error) {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error("Claude rejected the credentials. See Setup in the README.");
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
  process.exitCode = 1;
} finally {
  await mcp.close();
}

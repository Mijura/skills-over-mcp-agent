import { initAgentModule, resolveAgentModule } from "@jigjoy/mozaik-agent"
import { SkillAgent } from "./skill-agent.js"
import { SkillLibrary } from "./skill-library.js"

const MCP_URL = process.env.MCP_URL ?? "http://127.0.0.1:3000/mcp"
const DEFAULT_MESSAGE = "Write release notes for v1.2.0: added dark mode, fixed a login crash"

async function main(): Promise<void> {
	const message = process.argv.slice(2).join(" ") || DEFAULT_MESSAGE

	const library = await SkillLibrary.connect(MCP_URL)
	try {
		console.log(`[skills/list] ${library.names.join(", ")}`)

		initAgentModule()
		const agent = await SkillAgent.create(resolveAgentModule(), library)

		console.log(`\nYou: ${message}\n`)
		console.log(`\nAgent: ${await agent.answer(message)}`)
	} finally {
		await library.close()
	}
}

main().catch((error: Error) => {
	console.error(error.message)
	if (error.cause instanceof Error) console.error(error.cause.message)
	process.exitCode = 1
})

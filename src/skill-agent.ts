import type { AgentModule, ContextItem, ModelMessageItem } from "@jigjoy/mozaik-agent"
import { createLoadSkill, defineLoadSkill } from "./load-skill-tool.js"
import type { SkillLibrary } from "./skill-library.js"

const MODEL = "gpt-6-luna"

type AgentRecord = Awaited<ReturnType<AgentModule["createAgent"]>>

/** Answers messages, loading a skill from the library when one matches. */
export class SkillAgent {
	private constructor(
		private readonly mozaik: AgentModule,
		private readonly agent: AgentRecord,
	) {}

	static async create(mozaik: AgentModule, library: SkillLibrary): Promise<SkillAgent> {
		const loadSkill = defineLoadSkill(library.names)
		mozaik.registerTool(loadSkill.name, createLoadSkill(library))

		const agent = await mozaik.createAgent({
			name: "skills-over-mcp-agent",
			instruction: `When a request matches a skill, load it first and follow it.\nSkills:\n${library.summary}`,
			tools: [loadSkill],
		})
		return new SkillAgent(mozaik, agent)
	}

	/** One advance: cruise control runs inferences and tool calls until the model answers. */
	async answer(message: string): Promise<string> {
		const { id: loopId } = await this.mozaik.createLoop({
			agentId: this.agent.id,
			mode: { type: "cruise_control" },
		})
		await this.mozaik.setInstruction({
			loopId,
			instruction: {
				type: "inference",
				parameters: {
					model: MODEL,
					tools: this.agent.tools,
					context: { items: [...this.agent.context.items, { type: "user_message", text: message }] },
				},
			},
		})

		const { loop } = await this.mozaik.steerLoop({ loopId, command: "advance" })
		return textOf(loop.done.at(-1)?.result?.items ?? [])
	}
}

function textOf(items: ContextItem[]): string {
	return items
		.filter((item): item is ModelMessageItem => item.type === "model_message")
		.map((item) => item.text)
		.join("\n")
}

import type { Tool, ToolDefinition } from "@jigjoy/mozaik-agent"
import type { SkillLibrary } from "./skill-library.js"

/** What the model sees. */
export function defineLoadSkill(skillNames: string[]): ToolDefinition {
	return {
		name: "load_skill",
		description: "Load a skill's instructions, or one of its supporting files.",
		strict: true,
		parameters: {
			type: "object",
			properties: {
				name: { type: "string", enum: skillNames },
				file: {
					type: ["string", "null"],
					description: "Supporting file, or null for SKILL.md",
				},
			},
			required: ["name", "file"],
			additionalProperties: false,
		},
	}
}

/** What runs when the model calls it. Mozaik reports errors back to the model. */
export function createLoadSkill(library: SkillLibrary): Tool {
	return {
		invoke: ({ name, file }) => library.read(name as string, (file as string | null) ?? undefined),
	}
}

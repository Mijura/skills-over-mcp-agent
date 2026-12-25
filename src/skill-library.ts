import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills"

type Skill = Awaited<ReturnType<SkillsClient["list"]>>["skills"][number]

/** The skills an MCP server offers: listed up front, read on demand. */
export class SkillLibrary {
	private constructor(
		private readonly connection: Client,
		private readonly client: SkillsClient,
		private readonly skills: Skill[],
	) {}

	static async connect(url: string): Promise<SkillLibrary> {
		const connection = new Client(
			{ name: "skills-over-mcp-agent", version: "0.1.0" },
			{ versionNegotiation: { mode: "auto" } },
		)
		try {
			await connection.connect(new StreamableHTTPClientTransport(new URL(url)))
		} catch (cause) {
			throw new Error(`Could not connect to ${url}. Is the MCP server running?`, { cause })
		}

		const client = new SkillsClient(connection)
		const { skills } = await client.list()
		return new SkillLibrary(connection, client, skills)
	}

	get names(): string[] {
		return this.skills.map((skill) => skill.frontmatter.name)
	}

	/** One line per skill: all the model sees until it loads one. */
	get summary(): string {
		return this.skills.map(({ frontmatter }) => `- ${frontmatter.name}: ${frontmatter.description}`).join("\n")
	}

	/** Reads SKILL.md, or a supporting file, verified against the listing. */
	async read(name: string, file?: string): Promise<string> {
		const skill = this.skills.find((s) => s.frontmatter.name === name)
		if (!skill) throw new Error(`Unknown skill: ${name}`)

		const { uri, text } = await this.client.read(skill, file)
		console.log(`[resources/read] ${uri}`)
		return text ?? "This file is not text."
	}

	close(): Promise<void> {
		return this.connection.close()
	}
}

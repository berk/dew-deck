import { CATEGORIES, categoryOf, confirmsOnKey, iconOf, type Preset, runsInBackground, shortTitleOf, titleOf } from "../commands";
import type { DewClient } from "../dew/client";
import { drawIcon, type Key, KeyAction, SetupError } from "../key";

export type CommandSettings = { commandId?: string; commandTitle?: string };

type CommandClient = Pick<DewClient, "listCommands" | "runCommand">;

export async function runCommand<S>(dew: Pick<DewClient, "runCommand">, key: Key<S>, id: string): Promise<void> {
	await dew.runCommand(id, { background: runsInBackground(id) });
	if (confirmsOnKey(id)) await key.showOk();
}

/** Runs any command from Dew's command bar. */
export class RunCommandKeys extends KeyAction<CommandSettings> {
	constructor(
		private readonly dew: CommandClient,
		logError: (message: string) => void,
	) {
		super(logError);
		this.sources = {
			getCommands: async () => {
				const commands = await dew.listCommands();
				const items = CATEGORIES.map((label) => ({
					label,
					children: commands
						.filter((command) => categoryOf(command.id) === label)
						.map(({ id, title }) => {
							const name = titleOf(id, title);
							return { value: id, label: name, data: { commandTitle: name } };
						}),
				})).filter((group) => group.children.length > 0);
				return { items };
			},
		};
	}

	protected override async draw(key: Key<CommandSettings>, { commandId, commandTitle }: CommandSettings) {
		if (!commandId) {
			await key.setImage(undefined);
			await key.setTitle(undefined);
			return;
		}
		await drawIcon(key, iconOf(commandId), shortTitleOf(commandId, commandTitle || commandId));
	}

	protected override async run(key: Key<CommandSettings>, { commandId }: CommandSettings) {
		if (!commandId) throw new SetupError("No command selected for this key.");
		await runCommand(this.dew, key, commandId);
	}
}

/** Runs one of a fixed list of commands. */
export class PresetCommandKeys extends KeyAction<CommandSettings> {
	constructor(
		private readonly dew: Pick<DewClient, "runCommand">,
		private readonly presets: Preset[],
		logError: (message: string) => void,
	) {
		super(logError);
		this.sources = {
			getPresets: async () => ({ items: presets.map(({ id, label }) => ({ value: id, label })) }),
		};
	}

	private presetFor({ commandId }: CommandSettings): Preset {
		return this.presets.find((preset) => preset.id === commandId) ?? this.presets[0];
	}

	protected override async draw(key: Key<CommandSettings>, settings: CommandSettings) {
		const { icon, label } = this.presetFor(settings);
		await drawIcon(key, icon, label);
	}

	protected override async run(key: Key<CommandSettings>, settings: CommandSettings) {
		await runCommand(this.dew, key, this.presetFor(settings).id);
	}
}

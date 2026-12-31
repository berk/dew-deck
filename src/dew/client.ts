import { setTimeout as sleep } from "node:timers/promises";
import { CommandError, type DewRunner, osascriptRunner } from "./runner";
import * as scripts from "./scripts";
import type { ScriptResult } from "./scripts";

export type Workspace = {
	id: string;
	title: string;
	/** An emoji, or an empty string when the workspace has none. */
	icon: string;
};

export type DewCommand = { id: string; title: string };

export type Page = { id: string; title: string; url: string; pinned: boolean };

export type PageGroup = { workspace: Workspace; pages: Page[] };

export type AudioPage = { id: string; title: string; muted: boolean; playing: boolean };

/** What Dew is showing right now. */
export type DewState = { workspace: Workspace | null; page: Page | null; audio: AudioPage[] };

export type DewErrorCode =
	| "notInstalled"
	| "notRunning"
	| "notAllowed"
	| "notReady"
	| "notFound"
	| "noPage"
	| "noAudio"
	| "refused"
	| "timeout"
	| "failed";

export class DewError extends Error {
	constructor(
		readonly code: DewErrorCode,
		message: string,
	) {
		super(message);
		this.name = "DewError";
	}
}

export interface DewClientOptions {
	/** How long to wait for Dew to finish starting. */
	startupTimeoutMs?: number;
	pollIntervalMs?: number;
}

type LaunchMode = "never" | "background" | "foreground";

/** Talks to the Dew browser through its AppleScript interface. */
export class DewClient {
	private readonly startupTimeoutMs: number;
	private readonly pollIntervalMs: number;

	constructor(
		private readonly runner: DewRunner = osascriptRunner,
		options: DewClientOptions = {},
	) {
		this.startupTimeoutMs = options.startupTimeoutMs ?? 15_000;
		this.pollIntervalMs = options.pollIntervalMs ?? 300;
	}

	/**
	 * Lists the workspaces in Dew's sidebar, without temporary incognito ones.
	 * Starts Dew in the background unless `launch` is false.
	 */
	async listWorkspaces({ launch = true }: { launch?: boolean } = {}): Promise<Workspace[]> {
		const workspaces = await this.call<(Workspace & { temporary: boolean })[]>(
			scripts.LIST_WORKSPACES,
			[],
			launch ? "background" : "never",
		);
		return workspaces.filter((workspace) => !workspace.temporary).map(toWorkspace);
	}

	/** Brings Dew forward and switches to the workspace. */
	async openWorkspace(id: string): Promise<Workspace> {
		return toWorkspace(await this.call<Workspace>(scripts.OPEN_WORKSPACE, [id], "foreground"));
	}

	/** Lists the commands from Dew's command bar. */
	async listCommands(): Promise<DewCommand[]> {
		const commands = await this.call<DewCommand[]>(scripts.LIST_COMMANDS, [], "background");
		return commands.map(({ id, title }) => ({ id, title: title || id }));
	}

	/** Runs a command by id. With `background`, Dew stays behind the current app. */
	async runCommand(id: string, { background = false }: { background?: boolean } = {}): Promise<void> {
		await this.call<string>(scripts.RUN_COMMAND, [id], background ? "background" : "foreground");
	}

	/** Lists open pages, grouped by workspace. */
	async listPages(): Promise<PageGroup[]> {
		const groups = await this.call<PageGroup[]>(scripts.LIST_PAGES, [], "background");
		return groups.map(({ workspace, pages }) => ({ workspace: toWorkspace(workspace), pages }));
	}

	/** Switches to a page, reopening it at `url` when it has been closed. */
	async goToPage(id: string, url = "", workspaceId = ""): Promise<Page & { workspaceId: string }> {
		return this.call(scripts.GO_TO_PAGE, [id, url, workspaceId], "foreground");
	}

	/** Opens addresses or searches in a workspace, or in the current one when `workspaceId` is empty. */
	async openPages(addresses: string[], { workspaceId = "", reuse = true } = {}): Promise<Workspace> {
		const request = { workspaceId, reuse, addresses: addresses.map(toAddress) };
		return toWorkspace(await this.call<Workspace>(scripts.OPEN_PAGES, [JSON.stringify(request)], "foreground"));
	}

	/** Reads what Dew shows, without launching it. */
	async getState({ audio = false }: { audio?: boolean } = {}): Promise<DewState> {
		const state = await this.call<DewState>(scripts.GET_STATE, [audio ? "audio" : ""], "never");
		return { ...state, workspace: state.workspace && toWorkspace(state.workspace) };
	}

	async togglePin(): Promise<Page> {
		return this.call(scripts.TOGGLE_PIN, [], "never");
	}

	/** Returns true when pages were muted and false when they were unmuted. */
	async toggleMute(): Promise<boolean> {
		return this.call(scripts.TOGGLE_MUTE, [], "never");
	}

	private async call<T>(script: string, args: string[], launch: LaunchMode): Promise<T> {
		let launched = false;
		const start = async () => {
			launched = true;
			try {
				await this.runner.launch({ background: launch === "background" });
			} catch (error) {
				throw toDewError(error);
			}
		};

		if (launch === "foreground") await start();

		let deadline = Date.now() + this.startupTimeoutMs;
		for (;;) {
			const result = await this.run<T>(script, args);
			switch (result.status) {
				case "ok":
					return result.value;
				case "notFound":
					throw new DewError(
						"notFound",
						script === scripts.GO_TO_PAGE
							? "This page is no longer open in Dew."
							: "This workspace no longer exists in Dew.",
					);
				case "noPage":
					throw new DewError("noPage", "Dew has no page open.");
				case "noAudio":
					throw new DewError("noAudio", "No page in Dew is playing audio.");
				case "notRunning":
					if (launch === "never") throw new DewError("notRunning", "Dew is not running.");
					if (!launched) {
						await start();
						deadline = Date.now() + this.startupTimeoutMs;
						continue;
					}
			}
			if (launch === "never" || Date.now() >= deadline) {
				throw new DewError("notReady", "Dew isn't ready yet. Open Dew and finish signing in or setting it up.");
			}
			await sleep(this.pollIntervalMs);
		}
	}

	private async run<T>(script: string, args: string[]): Promise<ScriptResult<T>> {
		try {
			return JSON.parse(await this.runner.runScript(script, args)) as ScriptResult<T>;
		} catch (error) {
			throw toDewError(error);
		}
	}
}

/** Adds https:// to bare domains, which Dew would otherwise open over http. */
export function toAddress(input: string): { address: string; key: string } {
	let address = input.trim();
	const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(address);
	if (!hasScheme && !/\s/.test(address)) {
		if (/^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?([/?#]|$)/i.test(address)) address = `http://${address}`;
		else if (/^[^/?#:@\s]+\.[a-z]{2,}(:\d+)?([/?#]|$)/i.test(address)) address = `https://${address}`;
	}
	// Searches have no key, so they always open a new page.
	const key = /^https?:\/\//i.test(address)
		? address.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "")
		: "";
	return { address, key };
}

function toWorkspace({ id, title, icon }: Workspace): Workspace {
	return { id, title: title ?? "", icon: emojiOnly(icon ?? "") };
}

/** Dew reports built-in and custom icons by name, such as "dew.mark". */
function emojiOnly(icon: string): string {
	const value = icon.trim();
	return /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(value) ? value : "";
}

function toDewError(error: unknown): DewError {
	const message = error instanceof Error ? error.message : String(error);
	const code = Number(/\((-?\d+)\)\s*$/.exec(message)?.[1]);

	if ((error instanceof CommandError && error.timedOut) || code === -1712) {
		return new DewError("timeout", "Dew didn't respond in time.");
	}
	if (code === -1743 || code === -1744) {
		return new DewError(
			"notAllowed",
			"Allow Stream Deck to control Dew in System Settings › Privacy & Security › Automation.",
		);
	}
	if (/Application can't be found|LSCopyApplicationURLsForBundleIdentifier|Unable to find application/i.test(message)) {
		return new DewError("notInstalled", "Dew isn't installed on this Mac.");
	}
	const detail = message.replace(/^(execution error: )?(Error: )+/, "");
	if (code === -10000) {
		// Dew's own explanation, such as "Pin page can't run right now".
		const reason = detail.replace(/\s*\(-10000\)\s*$/, "");
		return new DewError("refused", reason.charAt(0).toUpperCase() + reason.slice(1));
	}
	return new DewError("failed", `Couldn't reach Dew: ${detail}`);
}

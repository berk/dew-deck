import { type DewClient, DewError, type DewState } from "../dew/client";
import type { EmojiRenderer } from "../emoji-image";
import { drawIcon, type Key, KeyAction, messageOf, wrapTitle } from "../key";
import { runCommand } from "./command";

type LiveClient = Pick<DewClient, "getState" | "toggleMute" | "togglePin" | "runCommand">;

/** `null` means Dew is closed or unavailable. */
type Listener = { audio: boolean; update: (state: DewState | null) => Promise<void> };

/** Polls Dew's state while at least one live key is visible. */
export class DewWatcher {
	private readonly listeners = new Map<string, Listener>();
	private timer?: ReturnType<typeof setTimeout>;
	private pending?: Promise<void>;
	private pendingAudio = false;
	private lastError?: string;
	state: DewState | null = null;

	constructor(
		private readonly dew: Pick<DewClient, "getState">,
		private readonly logError: (message: string) => void,
		private readonly intervalMs = 2500,
	) {}

	watch(owner: string, listener: Listener): Promise<void> {
		this.listeners.set(owner, listener);
		return this.pending && (this.pendingAudio || !listener.audio) ? this.pending : this.refresh();
	}

	unwatch(owner: string): void {
		this.listeners.delete(owner);
		if (this.listeners.size === 0) clearTimeout(this.timer);
	}

	/** Reads the state now and updates every live key. */
	async refresh(): Promise<void> {
		// A read already under way may predate the change being refreshed for.
		if (this.pending) await this.pending;
		this.pending ??= this.poll().finally(() => (this.pending = undefined));
		return this.pending;
	}

	private async poll(): Promise<void> {
		clearTimeout(this.timer);
		const audio = [...this.listeners.values()].some((listener) => listener.audio);
		this.pendingAudio = audio;
		try {
			this.state = await this.dew.getState({ audio });
			this.lastError = undefined;
		} catch (error) {
			this.state = null;
			const quiet = error instanceof DewError && (error.code === "notRunning" || error.code === "notReady");
			const message = messageOf(error);
			if (!quiet && message !== this.lastError) this.logError(`Couldn't read Dew's state: ${message}`);
			this.lastError = message;
		}
		await Promise.all([...this.listeners.values()].map((listener) => listener.update(this.state)));
		clearTimeout(this.timer);
		if (this.listeners.size > 0) this.timer = setTimeout(() => void this.refresh(), this.intervalMs);
	}
}

abstract class LiveKeys<S extends object> extends KeyAction<S> {
	private readonly drawn = new WeakMap<object, string>();
	private readonly settings = new WeakMap<object, S>();
	protected audio = false;

	constructor(
		protected readonly dew: LiveClient,
		protected readonly watcher: DewWatcher,
		logError: (message: string) => void,
	) {
		super(logError);
	}

	override async appear(key: Key<S>, settings: S): Promise<void> {
		this.settings.set(key, settings);
		this.drawn.delete(key);
		await this.draw(key, settings);
		await this.watcher.watch(key.id, {
			audio: this.audio,
			update: () => this.draw(key, this.settings.get(key) ?? settings),
		});
	}

	override disappear(id: string): void {
		this.watcher.unwatch(id);
	}

	override async settingsChanged(key: Key<S>, settings: S): Promise<void> {
		this.settings.set(key, settings);
		await this.draw(key, settings);
	}

	override async press(key: Key<S>, settings: S): Promise<void> {
		await super.press(key, settings);
		await this.watcher.refresh();
	}

	protected override async draw(key: Key<S>, _settings: S): Promise<void> {
		const view = this.view(this.watcher.state);
		const signature = JSON.stringify(view);
		if (this.drawn.get(key) === signature) return;
		this.drawn.set(key, signature);
		await this.paint(key, view);
	}

	protected abstract view(state: DewState | null): View;
	protected abstract paint(key: Key<S>, view: View): Promise<void>;
}

type View = { title: string; on?: boolean; off?: boolean; emoji?: string };

export class MuteAudioKeys extends LiveKeys<{}> {
	protected override audio = true;

	protected override view(state: DewState | null): View {
		const pages = state?.audio ?? [];
		const audible = pages.filter((page) => page.playing && !page.muted);
		const shown = audible.length > 0 ? audible : pages.filter((page) => page.muted);
		if (shown.length === 0) return { title: "No audio", off: true };
		return {
			title: shown.length > 1 ? `${shown.length} pages` : shown[0].title || "Audio",
			on: audible.length > 0,
		};
	}

	protected override paint(key: Key<{}>, { title, on, off }: View) {
		if (off) return drawIcon(key, "volume", title, "idle");
		return on ? drawIcon(key, "volume", title, "active") : drawIcon(key, "mute", title, "alert");
	}

	protected override async run() {
		await this.dew.toggleMute();
	}
}

export class PinToggleKeys extends LiveKeys<{}> {
	protected override view(state: DewState | null): View {
		const page = state?.page;
		if (!page?.url) return { title: "Pin", off: true };
		return { title: page.pinned ? "Pinned" : "Pin", on: page.pinned };
	}

	protected override paint(key: Key<{}>, { title, on, off }: View) {
		return drawIcon(key, "pin", title, off ? "idle" : on ? "active" : "default");
	}

	protected override async run() {
		await this.dew.togglePin();
	}
}

export type CurrentWorkspaceSettings = { onPress?: string };

const PRESS_COMMANDS = new Set(["showAllWorkspaces", "nextWorkspace", "previousWorkspace"]);

export class CurrentWorkspaceKeys extends LiveKeys<CurrentWorkspaceSettings> {
	constructor(
		dew: LiveClient,
		watcher: DewWatcher,
		logError: (message: string) => void,
		private readonly renderEmoji: EmojiRenderer,
	) {
		super(dew, watcher, logError);
	}

	protected override view(state: DewState | null): View {
		const workspace = state?.workspace;
		return workspace ? { title: workspace.title, emoji: workspace.icon } : { title: "Dew", off: true };
	}

	protected override async paint(key: Key<CurrentWorkspaceSettings>, view: View) {
		if (view.off) return drawIcon(key, "drop", view.title, "idle");
		if (!view.emoji) return drawIcon(key, "drop", view.title);
		const lines = wrapTitle(view.title);
		try {
			await key.setImage(await this.renderEmoji(view.emoji, lines.length > 1 ? 50 : 58));
		} catch (error) {
			this.logError(`Couldn't draw the workspace icon: ${messageOf(error)}`);
			return drawIcon(key, "drop", view.title);
		}
		await key.setTitle(lines.join("\n"));
	}

	protected override async run(key: Key<CurrentWorkspaceSettings>, { onPress }: CurrentWorkspaceSettings) {
		await runCommand(this.dew, key, onPress && PRESS_COMMANDS.has(onPress) ? onPress : "showAllWorkspaces");
	}
}

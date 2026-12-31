import streamDeck, {
	type DidReceiveSettingsEvent,
	type KeyDownEvent,
	type SendToPluginEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { KeyAction } from "../key";

type Settings = Record<string, string | boolean | undefined>;

/** Connects a KeyAction to the Stream Deck SDK. */
export class StreamDeckKeyAction extends SingletonAction<Settings> {
	override readonly manifestId: string;

	constructor(
		name: string,
		private readonly keys: KeyAction<any>,
	) {
		super();
		this.manifestId = `ai.berk.dew-deck.${name}`;
	}

	override async onWillAppear(ev: WillAppearEvent<Settings>): Promise<void> {
		if (ev.action.isKey()) await this.keys.appear(ev.action, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		this.keys.disappear(ev.action.id);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): Promise<void> {
		if (ev.action.isKey()) await this.keys.settingsChanged(ev.action, ev.payload.settings);
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		await this.keys.press(ev.action, ev.payload.settings);
	}

	override async onSendToPlugin(ev: SendToPluginEvent<{ event?: string }, Settings>): Promise<void> {
		const event = ev.payload?.event;
		if (!event || !ev.action.isKey()) return;
		const response = await this.keys.request(ev.action, event);
		// The user may have moved to another key while Dew was answering.
		if (response && streamDeck.ui.action?.id === ev.action.id) await streamDeck.ui.sendToPropertyInspector(response);
	}
}

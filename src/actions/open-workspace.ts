import streamDeck, {
	action,
	type DidReceiveSettingsEvent,
	type KeyDownEvent,
	type SendToPluginEvent,
	SingletonAction,
	type WillAppearEvent,
} from "@elgato/streamdeck";
import type { DewClient } from "../dew/client";
import { renderEmoji } from "../emoji-image";
import { GET_WORKSPACES, type OpenWorkspaceSettings, WorkspaceKeys } from "../workspace-key";

type PickerRequest = { event?: string };

@action({ UUID: "ai.berk.dew-deck.open-workspace" })
export class OpenWorkspace extends SingletonAction<OpenWorkspaceSettings> {
	private readonly keys: WorkspaceKeys;

	constructor(dew: DewClient) {
		super();
		this.keys = new WorkspaceKeys(dew, (message) => streamDeck.logger.error(message), renderEmoji);
	}

	override async onWillAppear(ev: WillAppearEvent<OpenWorkspaceSettings>): Promise<void> {
		if (ev.action.isKey()) await this.keys.appear(ev.action, ev.payload.settings);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<OpenWorkspaceSettings>): Promise<void> {
		if (ev.action.isKey()) await this.keys.settingsChanged(ev.action, ev.payload.settings);
	}

	override async onKeyDown(ev: KeyDownEvent<OpenWorkspaceSettings>): Promise<void> {
		await this.keys.press(ev.action, ev.payload.settings);
	}

	override async onSendToPlugin(ev: SendToPluginEvent<PickerRequest, OpenWorkspaceSettings>): Promise<void> {
		if (ev.payload?.event !== GET_WORKSPACES || !ev.action.isKey()) return;
		const response = await this.keys.listForPicker(ev.action);
		// The user may have moved to another key while Dew was answering.
		if (streamDeck.ui.action?.id === ev.action.id) await streamDeck.ui.sendToPropertyInspector(response);
	}
}

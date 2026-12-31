import streamDeck from "@elgato/streamdeck";
import { StreamDeckKeyAction } from "./actions/key-action";
import { OpenWorkspace } from "./actions/open-workspace";
import { PRESET_GROUPS } from "./commands";
import { DewClient } from "./dew/client";
import { renderEmoji } from "./emoji-image";
import type { KeyAction } from "./key";
import { PresetCommandKeys, RunCommandKeys } from "./keys/command";
import { CurrentWorkspaceKeys, DewWatcher, MuteAudioKeys, PinToggleKeys } from "./keys/live";
import { GoToPageKeys, OpenPageInKeys } from "./keys/pages";

streamDeck.logger.setLevel("info");

const dew = new DewClient();
const logError = (message: string) => streamDeck.logger.error(message);
const watcher = new DewWatcher(dew, logError);

const actions: Record<string, KeyAction<any>> = {
	"run-command": new RunCommandKeys(dew, logError),
	"open-page-in": new OpenPageInKeys(dew, logError, renderEmoji),
	"go-to-page": new GoToPageKeys(dew, logError),
	"mute-audio": new MuteAudioKeys(dew, watcher, logError),
	"pin-toggle": new PinToggleKeys(dew, watcher, logError),
	"current-workspace": new CurrentWorkspaceKeys(dew, watcher, logError, renderEmoji),
};
for (const { action, presets } of PRESET_GROUPS) actions[action] = new PresetCommandKeys(dew, presets, logError);

streamDeck.actions.registerAction(new OpenWorkspace(dew));
for (const [name, keys] of Object.entries(actions)) streamDeck.actions.registerAction(new StreamDeckKeyAction(name, keys));

streamDeck.connect();

import assert from "node:assert/strict";
import { test } from "node:test";
import { DewError, type Workspace } from "../src/dew/client";
import { type OpenWorkspaceSettings, type WorkspaceKey, WorkspaceKeys } from "../src/workspace-key";
import { wrapTitle } from "../src/key";

const home: Workspace = { id: "A", title: "Home", icon: "🏠" };
const work: Workspace = { id: "B", title: "Work", icon: "" };

class FakeKey implements WorkspaceKey {
	title?: string;
	image?: string;
	alerts = 0;
	constructor(public settings: OpenWorkspaceSettings = {}) {}
	async getSettings() {
		return this.settings;
	}
	async setSettings(settings: OpenWorkspaceSettings) {
		this.settings = settings;
	}
	async setTitle(title?: string) {
		this.title = title;
	}
	async setImage(image?: string) {
		this.image = image && decodeURIComponent(image);
	}
	async showAlert() {
		this.alerts++;
	}
}

function setup(renderEmoji = async (emoji: string) => `emoji:${emoji}`) {
	const dew = {
		workspaces: [home, work],
		error: undefined as Error | undefined,
		launches: [] as (boolean | undefined)[],
		opened: [] as string[],
		async listWorkspaces(options?: { launch?: boolean }) {
			dew.launches.push(options?.launch);
			if (dew.error) throw dew.error;
			return dew.workspaces;
		},
		async openWorkspace(id: string) {
			if (dew.error) throw dew.error;
			dew.opened.push(id);
			return dew.workspaces.find((w) => w.id === id)!;
		},
	};
	const logs: string[] = [];
	return { dew, logs, keys: new WorkspaceKeys(dew, (message) => logs.push(message), renderEmoji) };
}

test("offers each workspace in the picker", async () => {
	const { keys } = setup();
	assert.deepEqual(await keys.listForPicker(new FakeKey()), {
		event: "getWorkspaces",
		items: [
			{ label: "🏠 Home", value: "A" },
			{ label: "Work", value: "B" },
		],
	});
});

test("explains why the list couldn't load and keeps the saved selection", async () => {
	const { dew, keys, logs } = setup();
	dew.error = new DewError("notAllowed", "Allow access.");
	const key = new FakeKey({ workspaceId: "A", workspaceLabel: "🏠 Home" });
	assert.deepEqual(await keys.listForPicker(key), { event: "getWorkspaces", items: [], error: "Allow access." });
	assert.equal(key.settings.workspaceId, "A");
	assert.equal(logs.length, 1);
});

test("explains when the saved workspace is gone", async () => {
	const { keys } = setup();
	const response = await keys.listForPicker(new FakeKey({ workspaceId: "Z" }));
	assert.match(response.error ?? "", /no longer exists/);
});

test("draws and saves the chosen workspace", async () => {
	const { keys } = setup();
	const key = new FakeKey();
	await keys.listForPicker(key);

	// The picker saves the new label before the new id.
	key.settings = { workspaceId: "B", workspaceLabel: "🏠 Home" };
	await keys.settingsChanged(key, key.settings);
	assert.equal(key.settings.workspaceLabel, "🏠 Home");

	key.settings = { workspaceId: "A", workspaceLabel: "🏠 Home" };
	await keys.settingsChanged(key, key.settings);
	assert.equal(key.title, "Home");
	assert.match(key.image ?? "", /🏠/);
	assert.equal(key.settings.workspaceIcon, "🏠");
});

test("draws the saved workspace without launching Dew", async () => {
	const { dew, keys } = setup();
	dew.error = new DewError("notRunning", "Dew is not running.");
	const key = new FakeKey({ workspaceId: "A", workspaceTitle: "Home", workspaceIcon: "🏠" });
	await keys.appear(key, key.settings);
	assert.equal(key.title, "Home");
	assert.deepEqual(dew.launches, [false]);
});

test("shares one request across keys and picks up renames", async () => {
	const { dew, keys } = setup();
	dew.workspaces = [{ ...home, title: "House" }, work];
	const a = new FakeKey({ workspaceId: "A", workspaceTitle: "Home" });
	const b = new FakeKey({ workspaceId: "B", workspaceTitle: "Work" });
	await Promise.all([keys.appear(a, a.settings), keys.appear(b, b.settings)]);
	assert.equal(dew.launches.length, 1);
	assert.equal(a.title, "House");
	assert.equal(a.settings.workspaceLabel, "🏠 House");
});

test("keeps the default look until a workspace is chosen", async () => {
	const { dew, keys } = setup();
	const key = new FakeKey();
	await keys.appear(key, key.settings);
	assert.equal(key.title, undefined);
	assert.equal(key.image, undefined);
	assert.deepEqual(dew.launches, []);
});

test("opens the chosen workspace on press", async () => {
	const { dew, keys } = setup();
	const key = new FakeKey({ workspaceId: "B" });
	await keys.press(key, key.settings);
	assert.deepEqual(dew.opened, ["B"]);
	assert.equal(key.alerts, 0);
	assert.equal(key.title, "Work");
});

test("alerts and logs when nothing is chosen or opening fails", async () => {
	const { dew, keys, logs } = setup();
	const empty = new FakeKey();
	await keys.press(empty, empty.settings);
	assert.equal(empty.alerts, 1);

	dew.error = new DewError("notFound", "Gone.");
	const key = new FakeKey({ workspaceId: "A" });
	await keys.press(key, key.settings);
	assert.equal(key.alerts, 1);
	assert.equal(logs.length, 2);
	assert.match(logs[1], /Gone/);
});

test("falls back to the droplet when the emoji can't be drawn", async () => {
	const { keys, logs } = setup(() => Promise.reject(new Error("nope")));
	const key = new FakeKey({ workspaceId: "A" });
	await keys.appear(key, key.settings);
	assert.match(key.image ?? "", /<path/);
	assert.ok(logs.length > 0);
});

test("ignores a slow image for an earlier selection", async () => {
	let release = (_: string) => {};
	const { keys } = setup(() => new Promise((resolve) => (release = resolve)));
	const key = new FakeKey();
	const slow = keys.settingsChanged(key, { workspaceId: "A", workspaceTitle: "Home", workspaceIcon: "🏠" });
	await keys.settingsChanged(key, { workspaceId: "B", workspaceTitle: "Work" });
	release("emoji:🏠");
	await slow;
	assert.equal(key.title, "Work");
	assert.match(key.image ?? "", /<path/);
});

test("fits titles onto a key", () => {
	assert.deepEqual(wrapTitle("Junk drawer"), ["Junk drawer"]);
	assert.deepEqual(wrapTitle("Side projects"), ["Side", "projects"]);
	assert.deepEqual(wrapTitle("someone@example.com"), ["someone@ex…"]);
});

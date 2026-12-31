import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { categoryOf, PRESET_GROUPS } from "../src/commands";
import { DewClient, toAddress } from "../src/dew/client";
import type { DewRunner } from "../src/dew/runner";
import type { Key, PickerGroup, PickerItem } from "../src/key";
import { PresetCommandKeys, RunCommandKeys } from "../src/keys/command";
import { CurrentWorkspaceKeys, DewWatcher, MuteAudioKeys, PinToggleKeys } from "../src/keys/live";
import { GoToPageKeys, nameOf, OpenPageInKeys } from "../src/keys/pages";

type FakePage = { id: string; title: string; url: string; ws: string; pinned?: boolean; muted?: boolean; playingAudio?: boolean };

const missing = () => Object.assign(new Error("Can't get object."), { errorNumber: -1728 });

/** A small model of Dew that the real scripts run against. */
class FakeDew implements DewRunner {
	running = true;
	launches: boolean[] = [];
	ran: string[] = [];
	active = "W1";
	activePage?: string = "P1";
	created = 0;
	workspaces = [
		{ id: "W1", title: "Home", icon: "🏠" },
		{ id: "W2", title: "Work", icon: "" },
	];
	pages: FakePage[] = [
		{ id: "P1", title: "Mail", url: "https://mail.example.com/", ws: "W1" },
		{ id: "P2", title: "Docs", url: "https://docs.example.com/", ws: "W1", pinned: true },
		{ id: "P3", title: "Board", url: "https://board.example.com/", ws: "W2" },
	];
	commands = [
		{ id: "nextWorkspace", name: "Go down a workspace", shortcut: "ctrl+2" },
		{ id: "quickCreate.figma.side", name: "New Figma file", shortcut: "" },
		{ id: "showHelp", name: "Show help", shortcut: "" },
	];

	page(id: string) {
		return this.pages.find((p) => p.id === id)!;
	}

	async launch({ background }: { background: boolean }) {
		this.launches.push(background);
		this.running = true;
	}

	async runScript(script: string, args: string[]) {
		const props = (p: FakePage) => ({ pinned: false, muted: false, playingAudio: false, ...p });
		const tab = (id?: string): any => {
			const find = () => this.pages.find((p) => p.id === id) ?? (() => { throw missing(); })();
			return {
				exists: () => this.pages.some((p) => p.id === id),
				id: () => find().id,
				properties: () => props(find()),
				workspace: { id: () => find().ws },
				select: () => {
					this.activePage = find().id;
					this.active = find().ws;
				},
				set pinned(v: boolean) { find().pinned = v; },
				set muted(v: boolean) { find().muted = v; },
			};
		};
		const tabs = (list: FakePage[]): any => ({
			byId: tab,
			properties: () => list.map(props),
			whose: ({ _or }: any) => tabs(list.filter((p) => _or.some((c: any) => (props(p) as any)[Object.keys(c)[0]]))),
		});
		const workspace = (id: string): any => {
			const found = this.workspaces.find((w) => w.id === id);
			return {
				_id: id,
				exists: () => !!found,
				id: () => id,
				focus: () => (this.active = id),
				properties: () => found,
				tabs: tabs(this.pages.filter((p) => p.ws === id)),
			};
		};
		const collection = (list: any[], extra = {}): any =>
			new Proxy({ length: list.length, ...extra } as any, {
				get: (t, k: string) => (k in t ? t[k] : () => list.map((x) => x[k] ?? false)),
			});
		const dew = {
			running: () => this.running,
			workspaces: collection(this.workspaces, { byId: workspace }),
			commands: collection(this.commands),
			tabs: tabs(this.pages),
			windows: Object.assign([{ activeWorkspace: workspace(this.active), activeTab: tab(this.activePage) }]),
			runCommand: (id: string) => (this.ran.push(id), id),
			make: ({ at, withProperties }: any) => {
				const id = `N${++this.created}`;
				this.pages.push({ id, title: "New", url: withProperties.url, ws: at._id });
				return tab(id);
			},
		};
		return runInNewContext(`${script}; run(args)`, { Application: () => dew, args });
	}
}

let keyCount = 0;
class FakeKey<S = any> implements Key<S> {
	id = `k${++keyCount}`;
	title?: string;
	image?: string;
	alerts = 0;
	oks = 0;
	draws = 0;
	constructor(public settings: S = {} as S) {}
	async getSettings() { return this.settings; }
	async setSettings(s: S) { this.settings = s; }
	async setTitle(t?: string) { this.title = t; }
	async setImage(i?: string) { this.image = i && decodeURIComponent(i); this.draws++; }
	async showAlert() { this.alerts++; }
	async showOk() { this.oks++; }
}

const emoji = async (e: string) => `emoji:${e}`;

function setup() {
	const fake = new FakeDew();
	const dew = new DewClient(fake, { startupTimeoutMs: 20, pollIntervalMs: 1 });
	const logs: string[] = [];
	const log = (m: string) => void logs.push(m);
	return { fake, dew, logs, log, watcher: new DewWatcher(dew, log, 60_000) };
}

test("Run Command groups commands and runs the chosen one", async () => {
	const { fake, dew, log } = setup();
	const keys = new RunCommandKeys(dew, log);
	const key = new FakeKey();
	const groups = (await keys.request(key, "getCommands"))!.items as PickerGroup[];
	assert.deepEqual(groups.map((g) => g.label), ["Workspaces", "Quick create", "Other"]);
	assert.equal(groups[1].children[0].label, "New Figma file (side page)");

	await keys.press(key, {});
	assert.equal(key.alerts, 1);
	const settings = { commandId: "nextWorkspace", commandTitle: "Go down a workspace" };
	await keys.settingsChanged(key, settings);
	assert.equal(key.title, "Next\nworkspace");
	await keys.press(key, settings);
	assert.deepEqual(fake.ran, ["nextWorkspace"]);
	assert.deepEqual(fake.launches, [false]);
});

test("preset actions fall back to their first command", async () => {
	const { fake, dew, log } = setup();
	const keys = new PresetCommandKeys(dew, PRESET_GROUPS.find((g) => g.action === "page-command")!.presets, log);
	const key = new FakeKey();
	await keys.appear(key, {});
	assert.equal(key.title, "Copy link");
	await keys.press(key, {});
	await keys.press(key, { commandId: "doneMainPage" });
	assert.deepEqual(fake.ran, ["copyLinkMainPage", "doneMainPage"]);
	assert.equal(key.oks, 1);
	assert.deepEqual(fake.launches, [false]);
});

test("every preset group is in the manifest", () => {
	const manifest = JSON.parse(readFileSync("ai.berk.dew-deck.sdPlugin/manifest.json", "utf8"));
	const ids = manifest.Actions.map((a: any) => a.UUID);
	for (const { action } of PRESET_GROUPS) assert.ok(ids.includes(`ai.berk.dew-deck.${action}`), action);
});

test("commands land in sensible categories", () => {
	assert.equal(categoryOf("goBackToMainPinnedUrl"), "Pages");
	assert.equal(categoryOf("goBack"), "Navigation");
	assert.equal(categoryOf("togglePipInMainPage"), "Media");
	assert.equal(categoryOf("summarizeMainPage"), "Search & AI");
	assert.equal(categoryOf("toggleLeftPanel"), "Layout");
});

test("addresses are normalized", () => {
	assert.deepEqual(toAddress("www.Example.com/"), { address: "https://www.Example.com/", key: "example.com" });
	assert.equal(toAddress("localhost:3000").address, "http://localhost:3000");
	assert.deepEqual(toAddress("best coffee"), { address: "best coffee", key: "" });
	assert.equal(nameOf("https://www.github.com/foo"), "github.com");
});

test("Open Page In opens addresses in the chosen workspace and shows the first", async () => {
	const { fake, dew, log } = setup();
	const keys = new OpenPageInKeys(dew, log, emoji);
	const key = new FakeKey();
	const items = (await keys.request(key, "getWorkspaces"))!.items as PickerItem[];
	assert.deepEqual(items.map((i) => i.value), ["current", "W1", "W2"]);

	const settings = { addresses: "one.com\n\n two.com ", workspaceId: "W2" };
	await keys.settingsChanged(key, settings);
	assert.equal(key.title, "2 pages");
	await keys.press(key, settings);
	assert.equal(fake.page("N1").url, "https://one.com");
	assert.equal(fake.page("N2").ws, "W2");
	assert.equal(fake.activePage, "N1");
});

test("Open Page In reuses an open page unless told not to", async () => {
	const { fake, dew, log } = setup();
	const keys = new OpenPageInKeys(dew, log, emoji);
	const key = new FakeKey();
	await keys.press(key, { addresses: "docs.example.com", workspaceId: "current" });
	assert.equal(fake.activePage, "P2");
	assert.equal(fake.created, 0);
	await keys.press(key, { addresses: "docs.example.com", reuse: false });
	assert.equal(fake.created, 1);
	await keys.press(key, { addresses: "a.com", workspaceId: "gone" });
	await keys.press(key, {});
	assert.equal(key.alerts, 2);
});

test("Go to Page lists pinned pages first, jumps, and reopens closed pages", async () => {
	const { fake, dew, log } = setup();
	const keys = new GoToPageKeys(dew, log);
	const key = new FakeKey({ pageId: "P3", pageTitle: "Board", pageUrl: "https://board.example.com/", workspaceId: "W2" });
	const groups = (await keys.request(key, "getPages"))!.items as PickerGroup[];
	assert.deepEqual(groups[0].children.map((c) => c.value), ["P2", "P1"]);

	await keys.press(key, key.settings);
	assert.equal(fake.active, "W2");

	fake.pages = fake.pages.filter((p) => p.id !== "P3");
	fake.active = "W1";
	assert.match((await keys.request(key, "getPages"))!.error!, /reopens/);
	await keys.press(key, key.settings);
	assert.equal(key.settings.pageId, "N1");
	assert.equal(fake.page("N1").ws, "W2");
});

test("Mute Audio mutes playing pages and unmutes them again", async () => {
	const { fake, dew, log, watcher } = setup();
	const keys = new MuteAudioKeys(dew, watcher, log);
	const key = new FakeKey();
	await keys.appear(key, {});
	assert.equal(key.title, "No audio");
	await keys.press(key, {});
	assert.equal(key.alerts, 1);

	fake.page("P3").playingAudio = true;
	await watcher.refresh();
	assert.equal(key.title, "Board");
	const playing = key.image;
	const draws = key.draws;
	await watcher.refresh();
	assert.equal(key.draws, draws);

	await keys.press(key, {});
	assert.equal(fake.page("P3").muted, true);
	assert.notEqual(key.image, playing);
	await keys.press(key, {});
	assert.equal(fake.page("P3").muted, false);
	keys.disappear(key.id);
});

test("Pin Toggle follows and flips the current page", async () => {
	const { fake, dew, log, watcher } = setup();
	const keys = new PinToggleKeys(dew, watcher, log);
	const key = new FakeKey();
	await keys.appear(key, {});
	assert.equal(key.title, "Pin");
	await keys.press(key, {});
	assert.equal(key.title, "Pinned");
	fake.activePage = undefined;
	await keys.press(key, {});
	assert.equal(key.alerts, 1);
	keys.disappear(key.id);
});

test("Current Workspace shows the workspace without launching Dew", async () => {
	const { fake, dew, logs, log, watcher } = setup();
	const keys = new CurrentWorkspaceKeys(dew, watcher, log, emoji);
	const key = new FakeKey();
	fake.running = false;
	await keys.appear(key, {});
	assert.equal(key.title, "Dew");
	assert.deepEqual(fake.launches, []);
	assert.deepEqual(logs, []);

	fake.running = true;
	await watcher.refresh();
	assert.equal(key.title, "Home");
	assert.equal(key.image, "emoji:🏠");
	await keys.press(key, {});
	await keys.press(key, { onPress: "nextWorkspace" });
	assert.deepEqual(fake.ran, ["showAllWorkspaces", "nextWorkspace"]);
	keys.disappear(key.id);
});

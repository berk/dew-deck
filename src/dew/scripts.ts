import { DEW_BUNDLE_ID } from "./runner";

/** What every Dew script prints, as JSON. */
export type ScriptResult<T> =
	| { status: "ok"; value: T }
	| { status: "starting" }
	| { status: "notRunning" }
	| { status: "notFound" }
	| { status: "noPage" }
	| { status: "noAudio" };

/**
 * Wraps a script body that receives `dew` (the application) and `args` (strings)
 * and returns a ScriptResult. The body only runs while Dew is open and has loaded its workspaces.
 */
function dewScript(body: string): string {
	return `
function ok(value) { return { status: "ok", value: value === undefined ? null : value }; }
function workspaceOf(p) { return { id: p.id, title: p.title, icon: p.icon }; }
function pageOf(p) { return { id: p.id, title: p.title, url: p.url, pinned: p.pinned }; }
function ensureWindow(dew) { if (dew.windows.length === 0) dew.Window().make(); }
function activePage(dew) {
	if (dew.windows.length === 0) return null;
	try { return dew.windows[0].activeTab.properties(); } catch (error) {
		if (error.errorNumber === -1728) return null;
		throw error;
	}
}
function audioPages(dew) {
	return dew.tabs.whose({ _or: [{ playingAudio: true }, { muted: true }] }).properties();
}
function createPage(dew, workspace, url) {
	return dew.make({ new: "tab", at: workspace, withProperties: { url: url } }).id();
}
function run(args) {
	const dew = Application("${DEW_BUNDLE_ID}");
	let result;
	try {
		if (!dew.running()) {
			result = { status: "notRunning" };
		} else if (dew.workspaces.length === 0) {
			result = { status: "starting" };
		} else {
			result = (function () { ${body} })();
		}
	} catch (error) {
		if (!/still starting/i.test(error.message)) throw error;
		result = { status: "starting" };
	}
	return JSON.stringify(result);
}`;
}

export const LIST_WORKSPACES = dewScript(`
	const workspaces = dew.workspaces;
	const ids = workspaces.id();
	const titles = workspaces.title();
	const icons = workspaces.icon();
	const temporary = workspaces.temporary();
	return ok(ids.map(function (id, i) {
		return { id: id, title: titles[i], icon: icons[i], temporary: temporary[i] };
	}));
`);

export const OPEN_WORKSPACE = dewScript(`
	const workspace = dew.workspaces.byId(args[0]);
	if (!workspace.exists()) return { status: "notFound" };
	ensureWindow(dew);
	workspace.focus();
	return ok({ id: args[0], title: workspace.title(), icon: workspace.icon() });
`);

export const LIST_COMMANDS = dewScript(`
	const commands = dew.commands;
	const ids = commands.id();
	const titles = commands.name();
	return ok(ids.map(function (id, i) { return { id: id, title: titles[i] }; }));
`);

export const RUN_COMMAND = dewScript(`
	ensureWindow(dew);
	return ok(dew.runCommand(args[0]));
`);

export const LIST_PAGES = dewScript(`
	const ids = dew.workspaces.id();
	const titles = dew.workspaces.title();
	const icons = dew.workspaces.icon();
	const temporary = dew.workspaces.temporary();
	const groups = [];
	ids.forEach(function (id, i) {
		if (temporary[i]) return;
		const pages = dew.workspaces.byId(id).tabs.properties().filter(function (p) { return p.url; }).map(pageOf);
		if (pages.length > 0) groups.push({ workspace: { id: id, title: titles[i], icon: icons[i] }, pages: pages });
	});
	return ok(groups);
`);

/** args: page id, fallback address, fallback workspace id. */
export const GO_TO_PAGE = dewScript(`
	ensureWindow(dew);
	let page = dew.tabs.byId(args[0]);
	if (!page.exists()) {
		if (!args[1]) return { status: "notFound" };
		let workspace = dew.workspaces.byId(args[2]);
		if (!args[2] || !workspace.exists()) workspace = dew.workspaces.byId(dew.windows[0].activeWorkspace.id());
		page = dew.tabs.byId(createPage(dew, workspace, args[1]));
	}
	page.select();
	const result = pageOf(page.properties());
	result.workspaceId = page.workspace.id();
	return ok(result);
`);

/** args: JSON { workspaceId, addresses: [{ address, key }], reuse }. */
export const OPEN_PAGES = dewScript(`
	const request = JSON.parse(args[0]);
	function keyOf(url) {
		return String(url).toLowerCase().replace(/^https?:\\/\\//, "").replace(/^www\\./, "").replace(/\\/$/, "");
	}
	ensureWindow(dew);
	const workspace = dew.workspaces.byId(request.workspaceId || dew.windows[0].activeWorkspace.id());
	if (!workspace.exists()) return { status: "notFound" };
	workspace.focus();
	const existing = request.reuse ? workspace.tabs.properties() : [];
	const opened = request.addresses.map(function (entry) {
		if (entry.key) {
			for (let i = 0; i < existing.length; i++) {
				if (existing[i].url && keyOf(existing[i].url) === entry.key) return existing[i].id;
			}
		}
		return createPage(dew, workspace, entry.address);
	});
	dew.tabs.byId(opened[0]).select();
	return ok(workspaceOf(workspace.properties()));
`);

/** args: "audio" to include pages with sound. */
export const GET_STATE = dewScript(`
	const state = { workspace: null, page: null, audio: [] };
	if (dew.windows.length > 0) {
		try { state.workspace = workspaceOf(dew.windows[0].activeWorkspace.properties()); } catch (error) {
			if (error.errorNumber !== -1728) throw error;
		}
		const page = activePage(dew);
		if (page) state.page = pageOf(page);
	}
	if (args[0] === "audio") {
		state.audio = audioPages(dew).map(function (p) {
			return { id: p.id, title: p.title, muted: p.muted, playing: p.playingAudio };
		});
	}
	return ok(state);
`);

export const TOGGLE_PIN = dewScript(`
	const page = activePage(dew);
	if (!page || !page.url) return { status: "noPage" };
	const tab = dew.tabs.byId(page.id);
	tab.pinned = !page.pinned;
	return ok(pageOf(tab.properties()));
`);

/** Mutes every page that is playing, or unmutes muted pages when none is. */
export const TOGGLE_MUTE = dewScript(`
	const pages = audioPages(dew);
	const audible = pages.filter(function (p) { return p.playingAudio && !p.muted; });
	const targets = audible.length > 0 ? audible : pages.filter(function (p) { return p.muted; });
	if (targets.length === 0) return { status: "noAudio" };
	const mute = audible.length > 0;
	targets.forEach(function (p) { dew.tabs.byId(p.id).muted = mute; });
	return ok(mute);
`);

import type { IconName } from "./icons";

export type Preset = { id: string; label: string; icon: IconName };

export type PresetGroup = { action: string; presets: Preset[] };

const preset = (id: string, label: string, icon: IconName): Preset => ({ id, label, icon });

/** Curated commands. Each group is one action in Stream Deck; the first preset is its default. */
export const PRESET_GROUPS: PresetGroup[] = [
	{
		action: "workspace-command",
		presets: [
			preset("showAllWorkspaces", "All workspaces", "grid"),
			preset("nextWorkspace", "Next workspace", "next"),
			preset("previousWorkspace", "Previous workspace", "previous"),
			preset("createPrivateWorkspace", "Incognito", "incognito"),
			preset("tidyWorkspace", "Tidy pages", "tidy"),
		],
	},
	{
		action: "navigation-command",
		presets: [
			preset("reloadMainPage", "Reload", "reload"),
			preset("goBack", "Back", "previous"),
			preset("goForward", "Forward", "next"),
			preset("nextPage", "Next page", "down"),
			preset("previousPage", "Previous page", "up"),
			preset("previousLastAccessedPage", "Last page", "history"),
			preset("reopenClosedPage", "Reopen page", "history"),
			preset("undoLastAction", "Undo", "undo"),
		],
	},
	{
		action: "page-command",
		presets: [
			preset("copyLinkMainPage", "Copy link", "link"),
			preset("doneMainPage", "Mark done", "check"),
			preset("duplicateMainPage", "Duplicate", "copy"),
			preset("moveMainPage", "Move page", "move"),
			preset("goBackToMainPinnedUrl", "Reset pinned", "home"),
		],
	},
	{
		action: "layout-command",
		presets: [
			preset("focusMode", "Focus Mode", "focus"),
			preset("toggleLeftPanel", "Sidebar", "layout"),
			preset("sendToSideView", "Send to side", "split"),
			preset("sendToMainView", "Send to main", "swap"),
			preset("toggleMainPagePopOut", "Mini-window", "popout"),
		],
	},
	{
		action: "search-command",
		presets: [
			preset("lazySearch", "Search", "search"),
			preset("searchFromAnyApp", "Search anywhere", "search"),
			preset("lazySearchHistory", "History", "history"),
			preset("toggleAssistant", "Ask Dew", "sparkle"),
			preset("summarizeMainPage", "Summarize", "summary"),
			preset("translatePage", "Translate", "translate"),
			preset("sendToAgent", "Send to agent", "send"),
		],
	},
	{
		action: "media-command",
		presets: [
			preset("togglePipInMainPage", "Picture in Picture", "pip"),
			preset("mutePages", "Mute all", "mute"),
		],
	},
	{
		action: "create-command",
		presets: [
			preset("quickCreate.googleDoc", "Google Doc", "page"),
			preset("quickCreate.googleSheet", "Google Sheet", "grid"),
			preset("quickCreate.googleSlides", "Google Slides", "layout"),
			preset("quickCreate.googleCalendarEvent", "Calendar event", "calendar"),
			preset("quickCreate.googleMeetCall", "Meet call", "video"),
			preset("quickCreate.notionDoc", "Notion doc", "page"),
			preset("quickCreate.linearIssue", "Linear issue", "check"),
			preset("quickCreate.figma", "Figma file", "plus"),
			preset("quickCreate.figJam", "FigJam board", "plus"),
			preset("quickCreate.gitRepo", "Git repo", "code"),
		],
	},
	{
		action: "developer-command",
		presets: [
			preset("showInspectorMain", "Inspector", "code"),
			preset("showConsoleMain", "Console", "terminal"),
			preset("forceReloadPage", "Force reload", "reload"),
			preset("showTaskManager", "Task Manager", "activity"),
		],
	},
];

const PRESETS = new Map(PRESET_GROUPS.flatMap((group) => group.presets).map((p) => [p.id, p]));

/** Commands that work without taking over the screen. */
const BACKGROUND = new Set(["searchFromAnyApp", "mutePages", "togglePipInMainPage", "togglePipInSidePage", "copyLinkMainPage"]);

export const runsInBackground = (id: string): boolean => BACKGROUND.has(id);

/** Commands whose result isn't visible, so the key confirms them. */
export const confirmsOnKey = (id: string): boolean => id.startsWith("copyLink") || id.endsWith(".copyLink");

export const CATEGORIES = ["Workspaces", "Navigation", "Pages", "Layout", "Search & AI", "Media", "Quick create", "Developer", "Other"] as const;
export type Category = (typeof CATEGORIES)[number];

const CATEGORY_ICONS: Record<Category, IconName> = {
	Workspaces: "layers",
	Navigation: "compass",
	Pages: "page",
	Layout: "layout",
	"Search & AI": "search",
	Media: "play",
	"Quick create": "plus",
	Developer: "code",
	Other: "command",
};

const RULES: [RegExp, Category][] = [
	[/^quickCreate\.|NewDocs/, "Quick create"],
	[/Inspector|Console|forceReload|TaskManager|Extensions/, "Developer"],
	[/Pip|mute/, "Media"],
	[/Assistant|explain|translate|reword|summarize|Agent|askHowTo|lazySearch|searchFrom|edit.*Link|findText|searchShelves/i, "Search & AI"],
	[/workspace/i, "Workspaces"],
	[/^go(Back|Forward)(?!To)|Accessed|recentPage|^(next|previous)Page|reload|undo|reopen|scroll/i, "Navigation"],
	[/[Ff]ocus|Panel|sidebar|SideView|MainView|PopOut|Window|zoom|fitPage|SplitScreen/, "Layout"],
	[/Page|page|pin|Pin|favorite|Favorite|Folder|Shelves|Selection/, "Pages"],
];

export function categoryOf(id: string): Category {
	return RULES.find(([rule]) => rule.test(id))?.[1] ?? "Other";
}

export function iconOf(id: string): IconName {
	const preset = PRESETS.get(id);
	if (preset) return preset.icon;
	if (id.startsWith("save")) return "bookmark";
	return CATEGORY_ICONS[categoryOf(id)];
}

/** Dew gives the side-page version of a quick-create command the same title. */
export function titleOf(id: string, title: string): string {
	return id.startsWith("quickCreate.") && id.endsWith(".side") ? `${title} (side page)` : title;
}

export const shortTitleOf = (id: string, title: string): string => PRESETS.get(id)?.label ?? title;

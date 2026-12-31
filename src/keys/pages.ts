import { type DewClient, toAddress } from "../dew/client";
import type { EmojiRenderer } from "../emoji-image";
import { keySvg, svgUrl } from "../icons";
import { drawIcon, type Key, KeyAction, messageOf, SetupError, wrapTitle } from "../key";
import { labelOf } from "../workspace-key";

type PageClient = Pick<DewClient, "listWorkspaces" | "listPages" | "goToPage" | "openPages">;

export const CURRENT_WORKSPACE = "current";

export type OpenPageInSettings = {
	addresses?: string;
	workspaceId?: string;
	workspaceLabel?: string;
	workspaceIcon?: string;
	reuse?: boolean;
};

export const parseAddresses = (text = ""): string[] =>
	text
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean);

/** A short name for an address, such as "github.com". */
export function nameOf(address: string): string {
	const { address: full, key } = toAddress(address);
	if (!key) return address;
	try {
		return new URL(full).hostname.replace(/^www\./, "");
	} catch {
		return address;
	}
}

/** Opens one or more addresses in a chosen workspace. */
export class OpenPageInKeys extends KeyAction<OpenPageInSettings> {
	private readonly latestDraw = new WeakMap<object, object>();

	constructor(
		private readonly dew: PageClient,
		logError: (message: string) => void,
		private readonly renderEmoji: EmojiRenderer,
	) {
		super(logError);
		this.sources = {
			getWorkspaces: async ({ workspaceId }) => {
				const workspaces = await dew.listWorkspaces();
				const items = [
					{ value: CURRENT_WORKSPACE, label: "Current workspace", data: { workspaceIcon: "" } },
					...workspaces.map((w) => ({ value: w.id, label: labelOf(w), data: { workspaceIcon: w.icon } })),
				];
				const gone = workspaceId && !items.some((item) => item.value === workspaceId);
				return gone ? { items, error: "This workspace no longer exists in Dew. Choose another one." } : { items };
			},
		};
	}

	protected override async draw(key: Key<OpenPageInSettings>, settings: OpenPageInSettings) {
		const draw = {};
		this.latestDraw.set(key, draw);
		const addresses = parseAddresses(settings.addresses);
		if (addresses.length === 0) {
			await key.setImage(undefined);
			await key.setTitle(undefined);
			return;
		}
		const lines = wrapTitle(addresses.length > 1 ? `${addresses.length} pages` : nameOf(addresses[0]));
		let image = svgUrl(keySvg(addresses.length > 1 ? "layers" : "globe", { lines: lines.length }));
		if (settings.workspaceIcon) {
			try {
				image = await this.renderEmoji(settings.workspaceIcon, lines.length > 1 ? 50 : 58);
			} catch (error) {
				this.logError(`Couldn't draw the workspace icon: ${messageOf(error)}`);
			}
		}
		if (this.latestDraw.get(key) !== draw) return;
		await key.setImage(image);
		await key.setTitle(lines.join("\n"));
	}

	protected override async run(_key: Key<OpenPageInSettings>, settings: OpenPageInSettings) {
		const addresses = parseAddresses(settings.addresses);
		if (addresses.length === 0) throw new SetupError("No address entered for this key.");
		const workspaceId = settings.workspaceId === CURRENT_WORKSPACE ? "" : (settings.workspaceId ?? "");
		await this.dew.openPages(addresses, { workspaceId, reuse: settings.reuse ?? true });
	}
}

export type GoToPageSettings = { pageId?: string; pageTitle?: string; pageUrl?: string; workspaceId?: string };

/** Jumps to a page that is already in Dew. */
export class GoToPageKeys extends KeyAction<GoToPageSettings> {
	constructor(
		private readonly dew: PageClient,
		logError: (message: string) => void,
	) {
		super(logError);
		this.sources = {
			getPages: async ({ pageId, pageUrl }) => {
				const groups = await dew.listPages();
				const items = groups.map(({ workspace, pages }) => ({
					label: labelOf(workspace),
					children: [...pages]
						.sort((a, b) => Number(b.pinned) - Number(a.pinned))
						.map((page) => ({
							value: page.id,
							label: page.title || nameOf(page.url),
							detail: page.pinned ? "📌" : "",
							data: { pageUrl: page.url, workspaceId: workspace.id },
						})),
				}));
				if (pageId && !items.some((group) => group.children.some((item) => item.value === pageId))) {
					return {
						items,
						error: pageUrl ? "This page is closed. Pressing the key reopens it." : "This page is no longer open in Dew.",
					};
				}
				return items.length > 0 ? { items } : { items, error: "Dew has no open pages." };
			},
		};
	}

	protected override async draw(key: Key<GoToPageSettings>, { pageId, pageTitle, pageUrl }: GoToPageSettings) {
		if (!pageId) {
			await key.setImage(undefined);
			await key.setTitle(undefined);
			return;
		}
		await drawIcon(key, "page", pageTitle || nameOf(pageUrl ?? ""));
	}

	protected override async run(key: Key<GoToPageSettings>, settings: GoToPageSettings) {
		const { pageId, pageUrl, workspaceId } = settings;
		if (!pageId) throw new SetupError("No page selected for this key.");
		const page = await this.dew.goToPage(pageId, pageUrl, workspaceId);
		const current = await key.getSettings();
		if (current.pageId !== pageId) return;
		const next = {
			...current,
			pageId: page.id,
			pageTitle: page.title || current.pageTitle || "",
			// Keep the address the page was chosen at, so a reopened page starts there.
			pageUrl: current.pageUrl || page.url,
			workspaceId: page.workspaceId,
		};
		if (JSON.stringify(next) !== JSON.stringify(current)) {
			await key.setSettings(next);
			await this.draw(key, next);
		}
	}
}

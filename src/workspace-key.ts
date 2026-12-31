import type { DewClient, Workspace } from "./dew/client";
import type { EmojiRenderer } from "./emoji-image";
import { messageOf, wrapTitle } from "./key";

export type OpenWorkspaceSettings = {
	workspaceId?: string;
	/** Written by the picker. */
	workspaceLabel?: string;
	/** Saved so the key can be drawn while Dew is closed. */
	workspaceTitle?: string;
	workspaceIcon?: string;
};

export interface WorkspaceKey {
	getSettings(): Promise<OpenWorkspaceSettings>;
	setSettings(settings: OpenWorkspaceSettings): Promise<void>;
	setTitle(title?: string): Promise<void>;
	setImage(image?: string): Promise<void>;
	showAlert(): Promise<void>;
}

export const GET_WORKSPACES = "getWorkspaces";

export type WorkspacesResponse = {
	event: typeof GET_WORKSPACES;
	items: { label: string; value: string }[];
	error?: string;
};

/** Behavior of the Open Workspace action, independent of the Stream Deck SDK. */
export class WorkspaceKeys {
	private readonly known = new Map<string, Workspace>();
	private backgroundLoad?: Promise<void>;
	private readonly latestDraw = new WeakMap<WorkspaceKey, object>();

	constructor(
		private readonly dew: Pick<DewClient, "listWorkspaces" | "openWorkspace">,
		private readonly logError: (message: string) => void,
		private readonly renderEmoji: EmojiRenderer,
	) {}

	/** Draws the saved workspace, then picks up any rename if Dew is open. */
	async appear(key: WorkspaceKey, settings: OpenWorkspaceSettings): Promise<void> {
		await this.draw(key, settings);
		if (!settings.workspaceId) return;

		// Keys on the same page appear together, so they share one request.
		this.backgroundLoad ??= this.load(false)
			.then(() => undefined)
			.catch(() => undefined)
			.finally(() => (this.backgroundLoad = undefined));
		await this.backgroundLoad;
		await this.sync(key);
	}

	async settingsChanged(key: WorkspaceKey, settings: OpenWorkspaceSettings): Promise<void> {
		await this.draw(key, settings);
		// The picker saves the label before the id, so only save once both match.
		const workspace = this.find(settings);
		if (workspace && settings.workspaceLabel === labelOf(workspace)) await this.save(key, settings, workspace);
	}

	async press(key: WorkspaceKey, settings: OpenWorkspaceSettings): Promise<void> {
		if (!settings.workspaceId) {
			this.logError("No workspace selected for this key.");
			await key.showAlert();
			return;
		}
		try {
			const workspace = await this.dew.openWorkspace(settings.workspaceId);
			this.known.set(workspace.id, workspace);
		} catch (error) {
			this.logError(`Couldn't open workspace ${settings.workspaceId}: ${messageOf(error)}`);
			await key.showAlert();
			return;
		}
		await this.sync(key);
	}

	/** Answers the picker's request for the list of workspaces. */
	async listForPicker(key: WorkspaceKey): Promise<WorkspacesResponse> {
		try {
			const workspaces = await this.load(true);
			const settings = await this.sync(key);
			const response: WorkspacesResponse = {
				event: GET_WORKSPACES,
				items: workspaces.map((workspace) => ({ label: labelOf(workspace), value: workspace.id })),
			};
			if (settings.workspaceId && !this.known.has(settings.workspaceId)) {
				response.error = "This workspace no longer exists in Dew. Choose another one.";
			} else if (workspaces.length === 0) {
				response.error = "Dew has no workspaces to choose from.";
			}
			return response;
		} catch (error) {
			this.logError(`Couldn't list workspaces: ${messageOf(error)}`);
			// With no items, the picker keeps showing the saved label.
			return { event: GET_WORKSPACES, items: [], error: messageOf(error) };
		}
	}

	private async load(launch: boolean): Promise<Workspace[]> {
		const workspaces = await this.dew.listWorkspaces({ launch });
		this.known.clear();
		for (const workspace of workspaces) this.known.set(workspace.id, workspace);
		return workspaces;
	}

	private find(settings: OpenWorkspaceSettings): Workspace | undefined {
		return settings.workspaceId ? this.known.get(settings.workspaceId) : undefined;
	}

	private async sync(key: WorkspaceKey): Promise<OpenWorkspaceSettings> {
		const settings = await key.getSettings();
		const workspace = this.find(settings);
		if (!workspace) return settings;
		const saved = await this.save(key, settings, workspace);
		await this.draw(key, saved);
		return saved;
	}

	private async save(
		key: WorkspaceKey,
		settings: OpenWorkspaceSettings,
		workspace: Workspace,
	): Promise<OpenWorkspaceSettings> {
		const next = {
			...settings,
			workspaceLabel: labelOf(workspace),
			workspaceTitle: workspace.title,
			workspaceIcon: workspace.icon,
		};
		if (
			next.workspaceLabel !== settings.workspaceLabel ||
			next.workspaceTitle !== settings.workspaceTitle ||
			next.workspaceIcon !== settings.workspaceIcon
		) {
			await key.setSettings(next);
		}
		return next;
	}

	private async draw(key: WorkspaceKey, settings: OpenWorkspaceSettings): Promise<void> {
		const draw = {};
		this.latestDraw.set(key, draw);
		if (!settings.workspaceId) {
			await key.setTitle(undefined);
			await key.setImage(undefined);
			return;
		}
		const workspace = this.find(settings);
		const title = workspace?.title ?? settings.workspaceTitle ?? settings.workspaceLabel ?? "";
		const icon = workspace?.icon ?? settings.workspaceIcon ?? "";
		const lines = wrapTitle(title);
		const image = await this.image(icon, lines.length > 1 ? 50 : 58);
		// A newer selection may have arrived while the image was being drawn.
		if (this.latestDraw.get(key) !== draw) return;
		await key.setImage(image);
		await key.setTitle(lines.join("\n"));
	}

	private async image(icon: string, centerY: number): Promise<string> {
		if (icon) {
			try {
				return await this.renderEmoji(icon, centerY);
			} catch (error) {
				this.logError(`Couldn't draw the workspace icon: ${messageOf(error)}`);
			}
		}
		return dropletImage(centerY);
	}
}

export function labelOf({ title, icon }: Workspace): string {
	return icon ? `${icon} ${title}` : title;
}

const DROP = "M50 8C50 8 22 42 22 62a28 28 0 0 0 56 0C78 42 50 8 50 8Z";

function dropletImage(centerY: number): string {
	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">` +
		`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6f8b"/><stop offset="1" stop-color="#0d2b45"/></linearGradient></defs>` +
		`<rect width="144" height="144" fill="url(#g)"/>` +
		`<path transform="translate(40 ${centerY - 32}) scale(0.64)" d="${DROP}" fill="#bff3ff"/></svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

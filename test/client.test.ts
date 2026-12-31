import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { DewClient, DewError, type DewErrorCode } from "../src/dew/client";
import { CommandError, type DewRunner } from "../src/dew/runner";

type FakeWorkspace = { id: string; title: string; icon: string; temporary?: boolean };

/** A stand-in for Dew that runs the real scripts against fake scripting objects. */
class FakeDew implements DewRunner {
	running = true;
	startingPolls = 0;
	windows = 1;
	focused?: string;
	launches: boolean[] = [];
	workspaces: FakeWorkspace[] = [
		{ id: "A", title: "Home", icon: "🏠" },
		{ id: "B", title: "Incognito", icon: "", temporary: true },
		{ id: "C", title: "Agent hub", icon: "dew.mark" },
	];

	async launch({ background }: { background: boolean }) {
		this.launches.push(background);
		this.running = true;
	}

	async runScript(script: string, args: string[]) {
		const list = this.startingPolls-- > 0 ? [] : this.workspaces;
		const column = (read: (w: FakeWorkspace) => unknown) => () => list.map(read);
		const dew = {
			running: () => this.running,
			workspaces: {
				length: list.length,
				id: column((w) => w.id),
				title: column((w) => w.title),
				icon: column((w) => w.icon),
				temporary: column((w) => w.temporary ?? false),
				byId: (id: string) => {
					const found = list.find((w) => w.id === id);
					return {
						exists: () => found !== undefined,
						focus: () => (this.focused = id),
						title: () => found?.title,
						icon: () => found?.icon,
					};
				},
			},
			windows: { length: this.windows },
			Window: () => ({ make: () => this.windows++ }),
		};
		return runInNewContext(`${script}; run(args)`, { Application: () => dew, args });
	}
}

const client = (runner: DewRunner) => new DewClient(runner, { startupTimeoutMs: 30, pollIntervalMs: 1 });

const failsWith = (code: DewErrorCode) => (error: unknown) => error instanceof DewError && error.code === code;

test("lists workspaces without temporary ones or named icons", async () => {
	const dew = new FakeDew();
	assert.deepEqual(await client(dew).listWorkspaces(), [
		{ id: "A", title: "Home", icon: "🏠" },
		{ id: "C", title: "Agent hub", icon: "" },
	]);
	assert.deepEqual(dew.launches, []);
});

test("starts Dew in the background to list workspaces and waits until it is ready", async () => {
	const dew = new FakeDew();
	dew.running = false;
	dew.startingPolls = 4;
	assert.equal((await client(dew).listWorkspaces()).length, 2);
	assert.deepEqual(dew.launches, [true]);
});

test("leaves Dew closed when asked not to launch it", async () => {
	const dew = new FakeDew();
	dew.running = false;
	await assert.rejects(client(dew).listWorkspaces({ launch: false }), failsWith("notRunning"));
	assert.deepEqual(dew.launches, []);
});

test("gives up when Dew never becomes ready", async () => {
	const dew = new FakeDew();
	dew.workspaces = [];
	await assert.rejects(client(dew).listWorkspaces(), failsWith("notReady"));
});

test("brings Dew forward, opens a window if needed, and focuses the workspace", async () => {
	const dew = new FakeDew();
	dew.windows = 0;
	assert.deepEqual(await client(dew).openWorkspace("A"), { id: "A", title: "Home", icon: "🏠" });
	assert.deepEqual(dew.launches, [false]);
	assert.equal(dew.windows, 1);
	assert.equal(dew.focused, "A");
});

test("reports a workspace that no longer exists", async () => {
	await assert.rejects(client(new FakeDew()).openWorkspace("Z"), failsWith("notFound"));
});

test("retries while Dew says it is still starting", async () => {
	const dew = new FakeDew();
	const run = dew.runScript.bind(dew);
	let calls = 0;
	dew.runScript = async (script, args) =>
		calls++ === 0
			? runInNewContext(`${script}; run(args)`, {
					args,
					Application: () => ({
						running: () => true,
						workspaces: {
							get length(): number {
								throw new Error("Dew is still starting");
							},
						},
					}),
				})
			: run(script, args);
	assert.equal((await client(dew).listWorkspaces()).length, 2);
});

test("maps script failures to readable errors", async () => {
	const cases: [CommandError, DewErrorCode][] = [
		[new CommandError("execution error: Error: Error: Not authorized to send Apple events to Dew. (-1743)"), "notAllowed"],
		[new CommandError("execution error: Error: Error: Application can't be found. (-2700)"), "notInstalled"],
		[new CommandError("execution error: Error: Error: AppleEvent timed out. (-1712)"), "timeout"],
		[new CommandError("Command failed", true), "timeout"],
		[new CommandError("execution error: Error: Error: something odd (-2700)"), "failed"],
		[new CommandError("execution error: Error: Error: Pin page can't run right now (-10000)"), "refused"],
	];
	for (const [error, code] of cases) {
		const runner: DewRunner = { runScript: () => Promise.reject(error), launch: async () => {} };
		await assert.rejects(client(runner).listWorkspaces(), failsWith(code));
	}
});

test("reports that Dew is missing when it can't be launched", async () => {
	const runner: DewRunner = {
		runScript: async () => "",
		launch: () =>
			Promise.reject(
				new CommandError("LSCopyApplicationURLsForBundleIdentifier() failed while trying to determine the application"),
			),
	};
	await assert.rejects(client(runner).openWorkspace("A"), failsWith("notInstalled"));
});

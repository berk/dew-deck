import { execFile } from "node:child_process";

export const DEW_BUNDLE_ID = "com.dewbrowser.macos";

/** Long enough for the user to answer the macOS automation prompt. */
const SCRIPT_TIMEOUT_MS = 60_000;

/** Runs scripts against Dew. Replaced by a stub in tests. */
export interface DewRunner {
	/** Runs a JavaScript for Automation script and returns what it prints. */
	runScript(script: string, args: string[]): Promise<string>;
	/** Launches Dew, or brings it forward when it is already running. */
	launch(options: { background: boolean }): Promise<void>;
}

export class CommandError extends Error {
	constructor(
		message: string,
		readonly timedOut = false,
	) {
		super(message);
	}
}

function exec(file: string, args: string[], timeout: number): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile(file, args, { timeout, encoding: "utf8" }, (error, stdout, stderr) => {
			if (error) {
				reject(new CommandError(stderr.trim() || error.message, Boolean(error.killed)));
			} else {
				resolve(stdout.trim());
			}
		});
	});
}

export const osascriptRunner: DewRunner = {
	runScript: (script, args) =>
		exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", script, "--", ...args], SCRIPT_TIMEOUT_MS),
	launch: async ({ background }) => {
		await exec("/usr/bin/open", [...(background ? ["-g"] : []), "-b", DEW_BUNDLE_ID], 15_000);
	},
};

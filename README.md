<img src="ai.berk.dew-deck.sdPlugin/imgs/plugin/marketplace.png" alt="DewDeck icon" width="96" height="96">

# DewDeck

DewDeck is an [Elgato Stream Deck](https://www.elgato.com/stream-deck) plugin for controlling the [Dew browser](https://dewbrowser.com) on macOS. Put your workspaces, pages, and favorite Dew commands on physical keys, and see what Dew is doing at a glance.

- **Jump anywhere.** Open a specific workspace or page with one press.
- **Open sites where they belong.** Launch one or more addresses or searches in a chosen workspace.
- **Run Dew's commands.** Choose from 46 curated commands with their own icons, or pick any of the roughly 200 commands in Dew's command bar.
- **See live state.** Keys follow your current workspace, whether the current page is pinned, and which pages are playing audio.

DewDeck talks to Dew locally through Dew's built-in AppleScript interface. It needs no account, API key, or browser extension.

## Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Getting started](#getting-started)
- [Actions](#actions)
- [Curated command actions](#curated-command-actions)
- [How keys behave](#how-keys-behave)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Architecture](#architecture)
- [Extending DewDeck](#extending-dewdeck)

## Requirements

- macOS 15 or later
- [Stream Deck](https://www.elgato.com/downloads) 7.1 or later
- The [Dew browser](https://dewbrowser.com), installed and set up
- [Node.js](https://nodejs.org/) 24 or later and [pnpm](https://pnpm.io/installation), only to build the plugin from source

All DewDeck actions are made for Stream Deck keys.

## Installation

### Build and link from source

Linking installs the plugin straight from your checkout, which is the best option if you plan to change the code.

```sh
git clone https://github.com/berk/dew-deck.git
cd dew-deck

pnpm install
pnpm build
pnpm exec streamdeck dev
pnpm exec streamdeck link ai.berk.dew-deck.sdPlugin
pnpm exec streamdeck restart ai.berk.dew-deck
```

`streamdeck dev` turns on Stream Deck's developer mode, `streamdeck link` connects the plugin folder to Stream Deck, and `streamdeck restart` starts the plugin.

A linked install depends on the checkout staying where it is. If you move or rename the folder, link it again from the new location:

```sh
pnpm exec streamdeck unlink ai.berk.dew-deck
pnpm exec streamdeck link ai.berk.dew-deck.sdPlugin
pnpm exec streamdeck restart ai.berk.dew-deck
```

### Create an installer

To install DewDeck on another Mac, package it as a standalone `.streamDeckPlugin` file:

```sh
pnpm build
pnpm exec streamdeck pack ai.berk.dew-deck.sdPlugin --output dist
```

Copy the file from `dist` to the other Mac and double-click it. Stream Deck runs the plugin with its own copy of Node.js, so that Mac doesn't need Node.js or pnpm installed. Add `--force` to overwrite an installer you built earlier.

### Uninstall

For a linked install, run the following. Your source files stay in place.

```sh
pnpm exec streamdeck unlink ai.berk.dew-deck
```

For a packaged install, remove DewDeck from the **Plugins** tab in Stream Deck's settings.

## Getting started

1. Open the Stream Deck app and find the **DewDeck** category in the actions list.
2. Drag an action, such as **Open Workspace**, onto an empty key.
3. The first time DewDeck contacts Dew, macOS asks whether Stream Deck may control Dew. Click **Allow**.
4. Configure the key in the settings panel below the keys, then press it.

That macOS Automation permission is the only permission DewDeck needs. You can leave **Let agents control Dew** in Dew's AI settings turned off.

## Actions

DewDeck includes 15 actions. The seven below have their own behavior, and the other eight are [curated command actions](#curated-command-actions).

| Action | What it does | Live state |
| --- | --- | :---: |
| [Open Workspace](#open-workspace) | Switches to a chosen workspace | |
| [Current Workspace](#current-workspace) | Shows the active workspace | ✓ |
| [Open Page In](#open-page-in) | Opens addresses or searches in a chosen workspace | |
| [Go to Page](#go-to-page) | Jumps to a page that is already in Dew | |
| [Pin Toggle](#pin-toggle) | Pins or unpins the current page | ✓ |
| [Mute Audio](#mute-audio) | Mutes or unmutes pages playing audio | ✓ |
| [Run Command](#run-command) | Runs any command from Dew's command bar | |

### Open Workspace

Brings Dew forward and switches to the workspace you choose.

- **Workspace:** The workspace to open. Temporary incognito workspaces are left out of the list.

The key shows the workspace's emoji and name. DewDeck remembers both, so the key still looks right while Dew is closed. If you rename the workspace or change its icon in Dew, the key picks up the change the next time it appears while Dew is running, when you press it, or when you load the workspace list in its settings.

### Current Workspace

Shows the emoji and name of the workspace Dew is displaying.

- **On press:** What pressing the key does.
  - **Show all workspaces** (default) opens Dew's gallery of workspaces.
  - **Next workspace** moves down one workspace.
  - **Previous workspace** moves up one workspace.

While Dew is closed or has no window open, the key is gray and reads **Dew**. Pressing it then launches Dew or opens a window.

### Open Page In

Opens one or more addresses in a chosen workspace. Use it for a single site that belongs in a particular workspace, or for a set of sites you open together.

- **Address:** One address or search per line.
- **Workspace:** Where to open the pages. Defaults to **Current workspace**.
- **Reuse the page if it's already open:** On by default. If the same address is already open in that workspace, DewDeck switches to it.

For example, a morning routine key could contain:

```text
calendar.google.com
github.com/notifications
weather forecast
```

DewDeck handles each line like this:

| You enter | Dew opens |
| --- | --- |
| `example.com` | `https://example.com` |
| `localhost:3000` or `192.168.1.10` | `http://localhost:3000` or `http://192.168.1.10` |
| `http://example.com` | The address exactly as entered |
| `weather forecast` | A web search |

When several lines are entered, Dew shows the first one after opening them all.

Reuse matching ignores letter case, `http` versus `https`, a leading `www.`, and a trailing slash. The rest of the address has to match, so `github.com` and `github.com/notifications` count as different pages. Searches always open a new page.

The key is labeled with the site's domain, or with a count such as **3 pages**. It shows the chosen workspace's emoji when there is one, and otherwise a globe or stacked-layers icon.

### Go to Page

Jumps straight to a specific page in Dew, switching to its workspace when needed.

- **Page:** The page to open. Pages are grouped by workspace, with pinned pages listed first and marked 📌.

The key follows that page even as you browse within it, and updates its label each time you press it. If the page has been closed, pressing the key reopens it at the address it had when you chose it. It reopens in the same workspace, or in the current one if that workspace no longer exists.

### Pin Toggle

Pins or unpins the current page. There is nothing to configure.

| Key shows | Meaning |
| --- | --- |
| **Pin** on dark blue | The current page isn't pinned. Press to pin it. |
| **Pinned** on bright blue | The current page is pinned. Press to unpin it. |
| **Pin** on gray | Dew is closed or has no page open. |

### Mute Audio

Mutes or unmutes audio across all of Dew's workspaces. There is nothing to configure.

| Key shows | Meaning | Pressing it |
| --- | --- | --- |
| Speaker on bright blue | Audio is playing | Mutes every page that is playing |
| Crossed-out speaker on red | Pages are muted and nothing else is playing | Unmutes every muted page |
| **No audio** on gray | Nothing is playing or muted | Shows a warning |

The label is the page's title, or a count such as **2 pages** when there are several.

### Run Command

Runs any command that Dew makes available from its command bar, including commands that aren't in the curated actions, such as zoom, bookmarks, downloads, and side-page controls.

- **Command:** The command to run. Commands are grouped into Workspaces, Navigation, Pages, Layout, Search & AI, Media, Quick create, Developer, and Other.

Quick-create commands that open in the side page are marked **(side page)**. The key shows the command's name and an icon for its category. Commands that also appear in a curated action use that action's shorter label and icon.

Some commands only work in certain situations. For example, side-page commands need a side page, and AI commands need Dew's AI features turned on. Dew also keeps a few sensitive commands, such as signing out, out of reach of other apps.

## Curated command actions

Each of these actions offers a short list of related commands in its **Command** dropdown. The first command is the default, so the key works as soon as you add it. Every command has its own icon and label.

| Action | Commands (default in bold) |
| --- | --- |
| **Workspace Command** | **All workspaces**, Next workspace, Previous workspace, Incognito, Tidy pages |
| **Navigation** | **Reload**, Back, Forward, Next page, Previous page, Last page, Reopen page, Undo |
| **Page Command** | **Copy link**, Mark done, Duplicate, Move page, Reset pinned |
| **Layout** | **Focus Mode**, Sidebar, Send to side, Send to main, Mini-window |
| **Search & AI** | **Search**, Search anywhere, History, Ask Dew, Summarize, Translate, Send to agent |
| **Media** | **Picture in Picture**, Mute all |
| **Quick Create** | **Google Doc**, Google Sheet, Google Slides, Calendar event, Meet call, Notion doc, Linear issue, Figma file, FigJam board, Git repo |
| **Developer Tools** | **Inspector**, Console, Force reload, Task Manager |

Quick Create covers ten common options. The rest, such as Canva, Word, and Asana, are in [Run Command](#run-command) under **Quick create**.

<details>
<summary><strong>Full command reference</strong></summary>

| Action | Command | What it does | Dew command ID |
| --- | --- | --- | --- |
| Workspace Command | All workspaces | Shows every workspace and its pages side by side | `showAllWorkspaces` |
| | Next workspace | Moves down one workspace | `nextWorkspace` |
| | Previous workspace | Moves up one workspace | `previousWorkspace` |
| | Incognito | Creates a private workspace | `createPrivateWorkspace` |
| | Tidy pages | Sorts loose pages into folders | `tidyWorkspace` |
| Navigation | Reload | Reloads the current page | `reloadMainPage` |
| | Back | Goes back in the page's history | `goBack` |
| | Forward | Goes forward in the page's history | `goForward` |
| | Next page | Moves down one page | `nextPage` |
| | Previous page | Moves up one page | `previousPage` |
| | Last page | Goes to the last page you accessed | `previousLastAccessedPage` |
| | Reopen page | Reopens a closed page | `reopenClosedPage` |
| | Undo | Undoes your last action in Dew | `undoLastAction` |
| Page Command | Copy link | Copies the current page's link | `copyLinkMainPage` |
| | Mark done | Marks the current page as done | `doneMainPage` |
| | Duplicate | Duplicates the current page | `duplicateMainPage` |
| | Move page | Moves the current page | `moveMainPage` |
| | Reset pinned | Returns a pinned page to its pinned address | `goBackToMainPinnedUrl` |
| Layout | Focus Mode | Turns Focus Mode on or off | `focusMode` |
| | Sidebar | Shows or hides the sidebar | `toggleLeftPanel` |
| | Send to side | Moves the current page into the side view | `sendToSideView` |
| | Send to main | Brings the side page back to the main view | `sendToMainView` |
| | Mini-window | Pops the current page out into a mini-window, or brings it back | `toggleMainPagePopOut` |
| Search & AI | Search | Opens Lazy Search to enter an address, search the web, or find a page | `lazySearch` |
| | Search anywhere | Opens Lazy Search over the app you're using | `searchFromAnyApp` |
| | History | Searches your browsing history | `lazySearchHistory` |
| | Ask Dew | Toggles the chat with Dew's assistant | `toggleAssistant` |
| | Summarize | Summarizes the current page | `summarizeMainPage` |
| | Translate | Translates the current page | `translatePage` |
| | Send to agent | Lets you point an agent at something on the page | `sendToAgent` |
| Media | Picture in Picture | Toggles Picture in Picture for the current page | `togglePipInMainPage` |
| | Mute all | Mutes every page currently playing audio | `mutePages` |
| Quick Create | Google Doc | Creates a Google Doc | `quickCreate.googleDoc` |
| | Google Sheet | Creates a Google Sheet | `quickCreate.googleSheet` |
| | Google Slides | Creates a Google Slides presentation | `quickCreate.googleSlides` |
| | Calendar event | Creates a Google Calendar event | `quickCreate.googleCalendarEvent` |
| | Meet call | Starts a Google Meet call | `quickCreate.googleMeetCall` |
| | Notion doc | Creates a Notion document | `quickCreate.notionDoc` |
| | Linear issue | Creates a Linear issue | `quickCreate.linearIssue` |
| | Figma file | Creates a Figma file | `quickCreate.figma` |
| | FigJam board | Creates a FigJam board | `quickCreate.figJam` |
| | Git repo | Creates a Git repository | `quickCreate.gitRepo` |
| Developer Tools | Inspector | Shows the inspector | `showInspectorMain` |
| | Console | Shows the console | `showConsoleMain` |
| | Force reload | Force-reloads the current page | `forceReloadPage` |
| | Task Manager | Opens the Task Manager | `showTaskManager` |

</details>

## How keys behave

### Launching and focusing Dew

Most actions launch Dew if needed, open a window if there isn't one, and bring Dew to the front. A few are designed to leave you where you are:

- **Copy link**, **Mute all**, **Picture in Picture** (including the side-page version), and **Search anywhere** run without bringing Dew forward. They still launch Dew in the background if it's closed.
- **Mute Audio** and **Pin Toggle** act in the background and require Dew to be running.
- Opening the settings for a key that lists workspaces, pages, or commands launches Dew in the background so the list can load.

After launching Dew, DewDeck waits up to 15 seconds for it to be ready.

### Live updates

**Current Workspace**, **Pin Toggle**, and **Mute Audio** check Dew's state about every 2.5 seconds, and immediately after you press one of them. Checking only happens while at least one of these keys is visible, and it never launches Dew.

### Colors and feedback

| Appearance | Meaning |
| --- | --- |
| Dark blue | Ready to use |
| Bright blue | Active, such as a pinned page or playing audio |
| Red | Audio is muted |
| Gray | Unavailable, usually because Dew is closed |
| Warning triangle | The action failed. See [Troubleshooting](#troubleshooting). |
| Check mark | A link was copied |

### Icons and labels

Workspace keys show the emoji you picked in Dew. Workspaces with no icon, or with one of Dew's built-in or custom icons, show a droplet. Labels wrap onto at most two lines and are shortened with an ellipsis when they don't fit.

### Searchable pickers

**Run Command** and **Go to Page** have a search box above their dropdowns.

- Type one or more words to filter. Results that start with your search come first.
- Search also matches the group name, so you can type a category or a workspace name. In **Run Command** you can search by command ID too.
- Press <kbd>Return</kbd> to choose the first result, <kbd>↓</kbd> to move into the list, or <kbd>Esc</kbd> to clear the search.

Pickers that load from Dew also have a refresh button for picking up recent changes.

## Troubleshooting

When an action fails, the key flashes a warning triangle and DewDeck writes the reason to its log. Problems loading a list also appear in the key's settings panel.

Look in the plugin's `logs` folder. The file ending in `.0.log` covers the current run and appears once there is something to log. Files with higher numbers are from earlier runs.

```sh
# Linked install, from the project folder
cat ai.berk.dew-deck.sdPlugin/logs/ai.berk.dew-deck.0.log

# Packaged install
cat ~/Library/Application\ Support/com.elgato.StreamDeck/Plugins/ai.berk.dew-deck.sdPlugin/logs/ai.berk.dew-deck.0.log
```

| Message | What to do |
| --- | --- |
| Allow Stream Deck to control Dew in System Settings › Privacy & Security › Automation. | Open that settings pane, expand **Stream Deck**, and turn on **Dew**. |
| Dew isn't installed on this Mac. | Install Dew in your Applications folder and open it once. |
| Dew isn't ready yet. Open Dew and finish signing in or setting it up. | Open Dew and complete any sign-in or setup screens. |
| Dew is not running. | Open Dew. **Mute Audio** and **Pin Toggle** don't launch it. |
| Dew didn't respond in time. | Check that Dew is responding and that no macOS permission prompt is waiting. |
| This workspace no longer exists in Dew. | Choose another workspace in the key's settings. |
| This page is closed. Pressing the key reopens it. | Nothing is wrong. Press the key to reopen the page. |
| Dew has no page open. | Open a page in Dew before using **Pin Toggle**. |
| No page in Dew is playing audio. | Start playing something in Dew before using **Mute Audio**. |
| No workspace selected, no command selected, no page selected, or no address entered | Finish setting up the key in its settings panel. |
| …can't run right now | Dew declined the command in its current state. For example, **Send to main** needs a side page. |
| Couldn't reach Dew | Update Dew and try again. The rest of the message has the underlying error. |

Other common issues:

- **DewDeck is missing from the actions list.** Quit and reopen Stream Deck. For a linked install, run `pnpm build` and `pnpm exec streamdeck restart ai.berk.dew-deck`, and check that `pnpm exec streamdeck list` shows the plugin.
- **A new workspace or page isn't in the list.** Click the refresh button next to the dropdown.
- **AI commands fail.** Make sure Dew's AI features are turned on.

## Development

DewDeck is written in TypeScript with the [Stream Deck SDK](https://docs.elgato.com/streamdeck/sdk/introduction/getting-started) and bundled with Rollup.

| Command | Description |
| --- | --- |
| `pnpm build` | Builds a minified bundle at `ai.berk.dew-deck.sdPlugin/bin/plugin.js`. |
| `pnpm watch` | Rebuilds on save with source maps and restarts the plugin in Stream Deck. Also watches `manifest.json`. |
| `pnpm test` | Type-checks the source and runs the unit tests. |
| `pnpm validate` | Validates the plugin with the Stream Deck CLI. |
| `pnpm exec streamdeck restart ai.berk.dew-deck` | Restarts the plugin manually. |

### Testing

Tests live in `test/` and use Node's built-in test runner. They run the real Dew scripts against a simulated model of Dew, so neither Dew nor Stream Deck has to be installed. `pnpm test` compiles them into `.test-build/`.

### Debugging

With [developer mode](https://docs.elgato.com/streamdeck/cli/commands/dev) on and `pnpm watch` running, start the **Attach to Plugin** configuration in VS Code and pick the DewDeck process. To inspect a settings panel, open it in Stream Deck and go to [http://localhost:23654/](http://localhost:23654/).

If the plugin fails to start at all, check Stream Deck's own logs in `~/Library/Logs/ElgatoStreamDeck/`.

## Architecture

```text
Stream Deck key / settings panel
        │
        ▼
src/actions/        Adapts Stream Deck SDK events
        │
        ▼
src/keys/           Decides what each key shows and does
        │
        ▼
src/dew/client.ts   Launches Dew, retries, and maps errors
        │
        ▼
src/dew/scripts.ts  JavaScript for Automation, run through osascript
        │
        ▼
Dew (com.dewbrowser.macos)
```

Action logic is kept separate from the Stream Deck SDK, and access to Dew goes through the `DewRunner` interface. That lets the tests cover both layers in plain Node.js.

### Project layout

```text
dew-deck/
├── ai.berk.dew-deck.sdPlugin/   The plugin Stream Deck loads
│   ├── manifest.json            Plugin metadata and the list of actions
│   ├── bin/                     Build output (generated)
│   ├── imgs/                    Plugin, action, and default key images
│   └── ui/                      Settings panels (property inspectors)
├── src/
│   ├── plugin.ts                Entry point that creates and registers actions
│   ├── key.ts                   KeyAction base class, error handling, and title wrapping
│   ├── commands.ts              Curated commands, categories, and per-command behavior
│   ├── icons.ts                 Icon paths, color tones, and SVG key rendering
│   ├── emoji-image.ts           Renders emoji to PNG with AppKit and caches them
│   ├── workspace-key.ts         Open Workspace logic
│   ├── actions/                 Stream Deck SDK adapters
│   ├── dew/                     Client, osascript runner, and scripts for Dew
│   └── keys/
│       ├── command.ts           Run Command and curated command actions
│       ├── live.ts              DewWatcher and the live-state actions
│       └── pages.ts             Open Page In and Go to Page
├── test/                        Unit tests
├── package.json
├── pnpm-lock.yaml
├── rollup.config.mjs
├── tsconfig.json
└── tsconfig.test.json
```

### Talking to Dew

Every script in `src/dew/scripts.ts` is wrapped by `dewScript`, which checks that Dew is running and has loaded its workspaces, then prints a JSON result. User input is passed as script arguments. `DewClient` interprets the result, retries while Dew starts up, and turns failures into a `DewError` with a readable message.

To browse Dew's full scripting interface, open `/Applications/Dew.app/Contents/Resources/Dew.sdef` in Script Editor.

### Settings panels

The panels in `ui/` use Elgato's `sdpi-components` along with a shared picker in `dewdeck.js`. A picker sends a named request to the plugin, such as `getCommands`, and the matching entry in the action's `sources` returns the items. An item's `data` is saved alongside the chosen value.

## Extending DewDeck

### Add a curated command

First find the command's ID. With Dew running:

```sh
osascript -l JavaScript -e '
const c = Application("com.dewbrowser.macos").commands;
const ids = c.id(), names = c.name();
ids.map((id, i) => id + " = " + names[i]).join("\n");'
```

Then add an entry to a group in `PRESET_GROUPS` in `src/commands.ts`:

```ts
preset("zoomIn", "Zoom in", "search"),
```

The arguments are the Dew command ID, the label shown on the key, and an icon from `src/icons.ts`. Keep labels short, since each line on a key holds 11 characters. The first entry in a group is its default.

To add a whole new group:

1. Add a `{ action, presets }` entry to `PRESET_GROUPS`. `src/plugin.ts` registers it automatically.
2. Copy an existing curated action in `manifest.json`, set its `UUID` to `ai.berk.dew-deck.<action>`, and keep `ui/preset-command.html` as its `PropertyInspectorPath`.
3. Add `icon.svg` and `key.svg` under `imgs/actions/<action>/`.

### Add a new kind of action

1. If the action needs something new from Dew, add a script in `src/dew/scripts.ts` and a method on `DewClient`.
2. Subclass `KeyAction` in `src/keys/` and implement `draw` and `run`. Add entries to `sources` for any lists the settings panel loads. For a key that follows Dew's state, subclass `LiveKeys` in `src/keys/live.ts` and implement `view`, `paint`, and `run`.
3. Register the class in the `actions` map in `src/plugin.ts`.
4. Add the action to `manifest.json` with the UUID `ai.berk.dew-deck.<name>`, plus its images.
5. If it has settings, add an HTML panel in `ui/`. The attributes supported by the shared picker are documented in `dewdeck.js`.
6. Cover the behavior in `test/actions.test.ts`, then run `pnpm test` and `pnpm validate`.

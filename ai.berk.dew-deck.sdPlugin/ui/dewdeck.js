// Shared helpers for DewDeck's settings panels.
(() => {
	const { streamDeckClient, useSettings } = SDPIComponents;
	let latest = {};
	streamDeckClient.didReceiveSettings.subscribe(({ payload }) => {
		if (payload?.settings) latest = payload.settings;
	});
	const [read] = useSettings("__unused");

	/** Saves several settings in one update. */
	async function save(values) {
		await read();
		const entries = Object.entries(values);
		entries.forEach(([name, value], i) => {
			const last = i === entries.length - 1;
			const [, set] = useSettings(name, null, 0, last);
			set(value);
		});
	}

	function request(event) {
		return new Promise((resolve) => {
			const listener = ({ payload }) => {
				if (payload?.event !== event) return;
				streamDeckClient.sendToPropertyInspector.unsubscribe(listener);
				resolve(payload);
			};
			streamDeckClient.sendToPropertyInspector.subscribe(listener);
			streamDeckClient.send("sendToPlugin", { event });
		});
	}

	function showMessage(text) {
		const row = document.getElementById("message-row");
		if (!row) return;
		row.querySelector(".message").textContent = text ?? "";
		row.hidden = !text;
	}

	const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

	/**
	 * Fills a container with a dropdown loaded from the plugin.
	 * data-source: request name. data-setting: setting holding the value.
	 * data-label-setting: setting holding the label. data-search: placeholder for a filter box.
	 * data-first: "true" selects the first item when nothing is saved and hides refresh.
 * data-default: value shown when nothing is saved.
	 */
	async function mountPicker(root) {
		const { source, setting, labelSetting, search, placeholder = "Choose…", first } = root.dataset;
		const filter = el("input", { type: "search", placeholder: search ?? "" });
		filter.setAttribute("aria-label", search ?? "");
		const select = el("select");
		select.setAttribute("aria-label", root.closest("sdpi-item")?.getAttribute("label") ?? "Choose");
		const refresh = el("button", { textContent: "↻", title: "Refresh" });
		refresh.setAttribute("aria-label", "Refresh");
		const row = el("div", { className: "picker-row" });
		row.append(select);
		if (first !== "true") row.append(refresh);
		if (search) root.append(filter);
		root.append(row);

		await read();
		let groups = [];
		let items = new Map();

		const option = (item) =>
			el("option", { value: item.value, textContent: item.detail ? `${item.detail} ${item.label}` : item.label });

		function render() {
			const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
			const current = latest[setting] || root.dataset.default;
			select.replaceChildren();

			if (words.length > 0) {
				const matches = [];
				for (const group of groups) {
					for (const item of group.children) {
						const text = `${item.label} ${item.value} ${item.detail ?? ""} ${group.label ?? ""}`.toLowerCase();
						if (words.every((word) => text.includes(word))) matches.push(item);
					}
				}
				const query = words.join(" ");
				const rank = (item) => (item.label.toLowerCase().startsWith(query) ? 0 : 1);
				matches.sort((a, b) => rank(a) - rank(b));
				select.size = 8;
				if (matches.length === 0) select.append(el("option", { textContent: "No matches", disabled: true }));
				matches.forEach((item) => select.append(option(item)));
				select.selectedIndex = -1;
				return;
			}

			select.removeAttribute("size");
			if (current && !items.has(current)) {
				select.append(el("option", { value: current, textContent: latest[labelSetting] || current, disabled: true }));
			} else if (!current && first !== "true") {
				select.append(el("option", { value: "", textContent: placeholder, disabled: true, hidden: true }));
			}
			for (const group of groups) {
				const parent = group.label ? select.appendChild(el("optgroup", { label: group.label })) : select;
				group.children.forEach((item) => parent.append(option(item)));
			}
			if (current) select.value = current;
			else select.selectedIndex = 0;
		}

		async function choose(value) {
			const item = items.get(value);
			if (!item) return;
			const values = { ...item.data };
			if (labelSetting) values[labelSetting] = item.label;
			values[setting] = item.value;
			latest = { ...latest, ...values };
			filter.value = "";
			showMessage("");
			render();
			await save(values);
		}

		async function load() {
			select.disabled = refresh.disabled = filter.disabled = true;
			select.replaceChildren(el("option", { textContent: "Loading…" }));
			const response = await request(source);
			groups = [];
			items = new Map();
			for (const entry of response.items ?? []) {
				if (entry.children) groups.push(entry);
				else if (groups.length && !groups.at(-1).label) groups.at(-1).children.push(entry);
				else groups.push({ children: [entry] });
			}
			for (const group of groups) for (const item of group.children) items.set(item.value, item);
			select.disabled = items.size === 0;
			filter.disabled = items.size === 0;
			refresh.disabled = false;
			showMessage(response.error);
			render();
		}

		filter.addEventListener("input", render);
		filter.addEventListener("keydown", (event) => {
			if (event.key === "Escape") {
				filter.value = "";
				render();
			} else if (filter.value.trim() && event.key === "Enter") {
				choose(select.options[0]?.value);
			} else if (filter.value.trim() && event.key === "ArrowDown") {
				event.preventDefault();
				select.focus();
				select.selectedIndex = 0;
			}
		});
		// In the filtered list, arrow keys only move; a click or Enter chooses.
		select.addEventListener("change", () => !select.hasAttribute("size") && choose(select.value));
		select.addEventListener("click", (event) => {
			if (select.hasAttribute("size") && event.target.tagName === "OPTION") choose(event.target.value);
		});
		select.addEventListener("keydown", (event) => {
			if (select.hasAttribute("size") && event.key === "Enter") choose(select.value);
		});
		refresh.addEventListener("click", load);

		await load();
	}

	document.querySelectorAll(".picker").forEach(mountPicker);
})();
